import NetInfo from '@react-native-community/netinfo';
import * as SecureStore from 'expo-secure-store';

import type { AccountDeletionStatus } from '@api/dto';
import { baseApi } from '@redux/api/baseApi';
import { createAppStore } from '@redux/Store';
import { AUTH_TOKEN_KEY, DELETION_SESSION_KEY } from '@shared/constants';
import { loginMe, logoutMe } from '../auth/thunks';
import { accountDeletionApi } from './api';
import { deletionCredentialEnded } from './slice';
import { readDeletionSession } from './storage';
import {
  cancelPendingDeletion,
  checkDeletionStatus,
  finishDeletedAccount,
  managePendingDeletion,
  openDeletionSession,
  submitDeletion,
} from './thunks';

const mockedRequest = jest.fn();

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();

  return {
    getItemAsync: jest.fn(async (key: string) => items.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void items.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void items.delete(key)),
  };
});

type Store = ReturnType<typeof createAppStore>;

// Every store a test makes, so its cache timers can be cleared when the test ends.
const stores: Store[] = [];
const newStore = () => {
  const store = createAppStore();
  stores.push(store);

  return store;
};

const NOW = Date.parse('2026-12-03T12:00:00.000Z');
const later = new Date(NOW + 15 * 60_000).toISOString();

const status = (state: AccountDeletionStatus['state'], overrides: Partial<AccountDeletionStatus> = {}) =>
  ({
    state,
    server_time: new Date(NOW).toISOString(),
    requested_at: state === 'active' ? null : new Date(NOW).toISOString(),
    scheduled_for: state === 'pending' ? '2026-12-10T12:00:00.000Z' : null,
    deleted_at: null,
    can_cancel: state === 'pending',
    session_expires_at: later,
    impact: { deleted_spaces: 1, kept_spaces: [] },
    ...overrides,
  }) as AccountDeletionStatus;

const session = (state: AccountDeletionStatus['state']) => ({
  data: { deletion_token: 'adt_secret', expires_at: later, status: status(state) },
});
const noAnswer = () => Promise.reject(new Error('Network Error'));
const refusal = (statusCode: number, code: string) =>
  Promise.reject({ response: { status: statusCode, data: { statusCode, code, message: code } } });

interface SentRequest {
  url: string;
  method?: string;
  credential?: string;
  data?: unknown;
}
const sent = () => mockedRequest.mock.calls.map(([config]: [SentRequest]) => config);

const signedIn = () => {
  const store = newStore();
  store.dispatch(loginMe.fulfilled('access', 'login', { email: 'anna@example.com', password: 'password1' }));

  return store;
};

const openFor = async (store: Store, state: AccountDeletionStatus['state'] = 'active') => {
  mockedRequest.mockResolvedValueOnce(session(state));

  return store.dispatch(
    openDeletionSession({ password: 'password1', account: { email: 'anna@example.com', name: 'Anna', userId: 7 } }),
  );
};

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW });
  await SecureStore.deleteItemAsync(DELETION_SESSION_KEY);
  await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
});

// A store's cache removals, subscription syncs and batched notifications run on timers; they all run here, before
// the environment is torn down.
afterEach(async () => {
  stores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  await jest.runAllTimersAsync();
  jest.useRealTimers();
});

describe('opening a deletion session', () => {
  it('sends the password with no credential and keeps the token out of the ordinary session', async () => {
    const store = signedIn();
    const opened = await openFor(store);

    expect(opened.kind).toBe('opened');
    expect(sent()[0]).toMatchObject({ url: '/users/account-deletion/session', credential: 'none' });
    expect(store.getState().accountDeletion.credential?.token).toBe('adt_secret');
    expect(store.getState().auth.isSignedIn).toBe(true);
    expect(store.getState().accountDeletion.screen).toBeNull();
  });

  it('ignores the answer when the ordinary session changed while it was on its way', async () => {
    const store = signedIn();
    mockedRequest.mockImplementationOnce(async () => {
      await store.dispatch(logoutMe());
      return session('active');
    });

    const opened = await store.dispatch(
      openDeletionSession({ password: 'password1', account: { email: 'anna@example.com', name: null, userId: 7 } }),
    );

    expect(opened).toMatchObject({ kind: 'failed', error: { isStale: true } });
    expect(store.getState().accountDeletion.credential).toBeNull();
  });
});

describe('signing in to a pending account', () => {
  it('opens deletion management without an ordinary session', async () => {
    const store = newStore();
    await SecureStore.setItemAsync(AUTH_TOKEN_KEY, 'old');
    mockedRequest.mockResolvedValueOnce(session('pending'));

    await store.dispatch(managePendingDeletion({ email: 'anna@example.com', password: 'password1', entry: 'signIn' }));

    const { accountDeletion, auth } = store.getState();
    expect(accountDeletion).toMatchObject({ screen: 'pending', entry: 'signIn' });
    expect(auth.isSignedIn).toBe(false);
    expect(await SecureStore.getItemAsync(AUTH_TOKEN_KEY)).toBeNull();
    expect(
      accountDeletionApi.endpoints.getDeletionStatus.select({ key: accountDeletion.credentialKey })(store.getState())
        .data?.state,
    ).toBe('pending');
  });

  it('leaves nothing behind when the deletion was cancelled meanwhile', async () => {
    const store = newStore();
    mockedRequest.mockResolvedValueOnce(session('active'));

    const result = await store.dispatch(
      managePendingDeletion({ email: 'anna@example.com', password: 'password1', entry: 'signIn' }),
    );

    expect(result.kind).toBe('notPending');
    expect(store.getState().accountDeletion).toMatchObject({ screen: null, credential: null });
  });
});

describe('a deletion request', () => {
  it('goes with the deletion session only, and keeps a lost answer open across a restart', async () => {
    const store = signedIn();
    await openFor(store);
    mockedRequest.mockImplementationOnce(noAnswer);

    const result = await store.dispatch(submitDeletion('seven_days'));

    expect(result).toEqual({ kind: 'failed', failure: { kind: 'unknown' } });
    expect(sent()[1]).toMatchObject({
      url: '/users/account-deletion/request',
      method: 'POST',
      credential: 'deletion',
      data: { mode: 'seven_days' },
    });
    expect(store.getState().accountDeletion.unanswered).toBe('seven_days');
    expect(await readDeletionSession()).toMatchObject({ token: 'adt_secret', unanswered: 'seven_days' });
  });

  it('is never sent when the device is confirmed offline', async () => {
    const store = signedIn();
    await openFor(store);
    jest.mocked(NetInfo.fetch).mockResolvedValueOnce({ isConnected: false } as never);

    expect(await store.dispatch(submitDeletion('immediate'))).toEqual({ kind: 'failed', failure: { kind: 'offline' } });
    expect(sent()).toHaveLength(1);
    expect(store.getState().accountDeletion.unanswered).toBeNull();
  });

  it('is not sent with an expired session, which then needs a new sign-in', async () => {
    const store = signedIn();
    await openFor(store);
    jest.setSystemTime(NOW + 16 * 60_000);

    expect(await store.dispatch(submitDeletion('immediate'))).toEqual({
      kind: 'failed',
      failure: { kind: 'sessionEnded' },
    });
    expect(sent()).toHaveLength(1);
    expect(store.getState().accountDeletion.credential).toBeNull();
  });

  it('drops an answer that arrives after its session ended', async () => {
    const store = signedIn();
    await openFor(store);
    mockedRequest.mockImplementationOnce(async () => {
      store.dispatch(deletionCredentialEnded());
      return { data: status('pending') };
    });

    expect(await store.dispatch(submitDeletion('seven_days'))).toEqual({ kind: 'failed', failure: { kind: 'stale' } });
  });
});

describe('the status check', () => {
  it('ends a session the server no longer accepts', async () => {
    const store = signedIn();
    await openFor(store);
    mockedRequest.mockImplementationOnce(() => refusal(403, 'ACCOUNT_DELETION_SESSION_INVALID'));

    expect(await store.dispatch(checkDeletionStatus())).toEqual({ kind: 'failed', failure: { kind: 'sessionEnded' } });
    expect(store.getState().accountDeletion.credential).toBeNull();
  });
});

describe('cancelling', () => {
  const pending = async () => {
    const store = newStore();
    mockedRequest.mockResolvedValueOnce(session('pending'));
    await store.dispatch(managePendingDeletion({ email: 'anna@example.com', password: 'password1', entry: 'signIn' }));

    return store;
  };

  it('starts the returned session and holds writes from before', async () => {
    const store = await pending();
    mockedRequest.mockResolvedValueOnce({ data: { access_token: 'fresh', status: status('active') } });

    expect(await store.dispatch(cancelPendingDeletion())).toEqual({ kind: 'cancelled' });

    const { auth, accountDeletion } = store.getState();
    expect(auth).toMatchObject({ isSignedIn: true, holdsPendingWrites: true });
    expect(accountDeletion).toMatchObject({ screen: 'cancelled', credential: null });
    expect(await SecureStore.getItemAsync(AUTH_TOKEN_KEY)).toBe('fresh');
    expect(await readDeletionSession()).toBeNull();
  });

  it('asks for the status when the deadline closed cancellation', async () => {
    const store = await pending();
    mockedRequest
      .mockImplementationOnce(() => refusal(409, 'ACCOUNT_DELETION_CANCEL_CLOSED'))
      .mockResolvedValueOnce({ data: status('finalizing') });

    expect(await store.dispatch(cancelPendingDeletion())).toMatchObject({
      kind: 'notCancellable',
      status: { state: 'finalizing' },
    });
    expect(store.getState().auth.isSignedIn).toBe(false);
  });
});

it('a deleted account leaves no credential, cache or stored session behind', async () => {
  const store = signedIn();
  await openFor(store);

  await store.dispatch(finishDeletedAccount());

  const { auth, accountDeletion } = store.getState();
  expect(auth.isSignedIn).toBe(false);
  expect(accountDeletion).toMatchObject({ screen: 'deleted', credential: null });
  expect(await SecureStore.getItemAsync(AUTH_TOKEN_KEY)).toBeNull();
  expect(await readDeletionSession()).toBeNull();
});

it('an ordinary logout ends deletion management too', async () => {
  const store = signedIn();
  await openFor(store);

  await store.dispatch(logoutMe());

  expect(store.getState().accountDeletion.credential).toBeNull();
});
