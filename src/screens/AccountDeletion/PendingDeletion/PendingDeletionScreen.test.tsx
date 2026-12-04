import type { ComponentType } from 'react';
import { useAppSelector } from '@redux/hooks';
import { Provider } from 'react-redux';
import NetInfo from '@react-native-community/netinfo';
import * as SecureStore from 'expo-secure-store';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { AccountDeletionStatus } from '@api/dto';
import { resetSheets, withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { accountDeletionApi } from '@redux/state/accountDeletion/api';
import type { DeletionSubmission } from '@redux/state/accountDeletion/initialState';
import { deletionSessionOpened, deletionSubmitted, pendingDeletionEntered } from '@redux/state/accountDeletion/slice';
import { AUTH_TOKEN_KEY } from '@shared/constants';
import { ScreenNames } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import DeletionCancelledScreen from '../DeletionCancelled/DeletionCancelledScreen';
import PendingDeletionScreen from './PendingDeletionScreen';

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
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);

jest.useFakeTimers();

const Stack = createNativeStackNavigator<RootStackParamList>();

interface Request {
  method?: string;
  url: string;
  credential?: string;
  data?: unknown;
}

type Answer = () => Promise<unknown>;

const status = (state: AccountDeletionStatus['state']): AccountDeletionStatus => ({
  state,
  server_time: new Date(Date.now()).toISOString(),
  requested_at: state === 'pending' ? new Date(Date.now()).toISOString() : null,
  scheduled_for: state === 'pending' ? new Date(Date.now() + 7 * 86_400_000).toISOString() : null,
  deleted_at: state === 'deleted' ? new Date(Date.now()).toISOString() : null,
  can_cancel: state === 'pending',
  session_expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  impact: state === 'deleted' ? null : { deleted_spaces: [], kept_spaces: [] },
});
const answer =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data });
const lost: Answer = () => Promise.reject({ message: 'Network Error' });

let answerStatus: Answer;
let answerCancel: Answer;
let answerRequest: Answer;

const settle = () => act(() => jest.advanceTimersByTimeAsync(0));

// As the root stack: the deletion screen decides which one shows.
const Shown = () => {
  const screenName = useAppSelector((state) => state.accountDeletion.screen);
  if (screenName === 'pending') return <PendingDeletionScreen />;
  if (screenName === 'cancelled') return <DeletionCancelledScreen />;
  return null;
};

const open = async (unanswered?: DeletionSubmission) => {
  mockedRequest.mockImplementation(({ url }: Request) => {
    if (url === '/users/account-deletion/status') return answerStatus();
    if (url === '/users/account-deletion/cancel') return answerCancel();
    if (url === '/users/account-deletion/request') return answerRequest();

    return new Promise(() => {});
  });

  const store = createAppStore();
  store.dispatch(
    deletionSessionOpened({
      token: 'adt_secret',
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      account: { email: 'anna@example.com', name: 'Anna', userId: 7 },
    }),
  );
  store.dispatch(pendingDeletionEntered('signIn'));
  if (unanswered) store.dispatch(deletionSubmitted(unanswered));
  await store.dispatch(
    accountDeletionApi.util.upsertQueryData(
      'getDeletionStatus',
      { key: store.getState().accountDeletion.credentialKey },
      status('pending'),
    ),
  );

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name={ScreenNames.PENDING_DELETION_SCREEN} component={Shown as ComponentType} />
            </Stack.Navigator>
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );
  await settle();

  return store;
};

const press = async (name: string) => {
  await act(async () => fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!));
  await settle();
};
const urls = () => mockedRequest.mock.calls.map(([{ url }]: [Request]) => url);

beforeEach(async () => {
  jest.clearAllMocks();
  resetSheets();
  await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  answerStatus = answer(status('pending'));
  answerCancel = answer({ access_token: 'fresh-access', status: status('active') });
  answerRequest = answer(status('deleted'));
});

it('shows the server’s deadline and says signing in did not cancel it', async () => {
  await open();

  expect(screen.getByText('Account deletion scheduled')).toBeTruthy();
  expect(screen.getByText('Deletion is still scheduled')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cancel deletion' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Delete now' })).toBeTruthy();
});

it('cancels with the new session it returns, saved before the app uses it', async () => {
  const store = await open();

  await press('Cancel deletion');

  expect(store.getState().accountDeletion).toMatchObject({ screen: 'cancelled', credential: null });
  expect(store.getState().auth).toMatchObject({
    isSignedIn: true,
    userToken: 'fresh-access',
    holdsPendingWrites: true,
  });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(AUTH_TOKEN_KEY, 'fresh-access');
  expect(screen.getByText('Deletion cancelled')).toBeTruthy();

  await press('Continue to the app');
  expect(store.getState().accountDeletion.screen).toBeNull();
});

it('sends no cancellation while confirmed offline, and says so', async () => {
  await open();
  jest.mocked(NetInfo.fetch).mockResolvedValueOnce({ isConnected: false } as never);

  await press('Cancel deletion');

  expect(screen.getByText('Couldn’t reach the server')).toBeTruthy();
  expect(urls()).not.toContain('/users/account-deletion/cancel');
});

it('asks the status after a lost cancellation instead of sending it again', async () => {
  const store = await open();
  answerCancel = lost;
  answerStatus = answer(status('active'));
  mockedRequest.mockClear();

  await press('Cancel deletion');

  expect(urls().filter((url) => url === '/users/account-deletion/cancel')).toHaveLength(1);
  expect(urls()).toContain('/users/account-deletion/status');
  // Cancelled, but the new session never arrived: Sign In carries on with the address.
  expect(store.getState().accountDeletion.screen).toBeNull();
  expect(store.getState().auth.signInNotice).toEqual({ email: 'anna@example.com', kind: 'deletionCancelled' });
});

it('deletes now only after its confirmation, then shows the receipt', async () => {
  const store = await open();

  await press('Delete now');
  expect(screen.getByText('Delete your account now?')).toBeTruthy();
  expect(urls()).not.toContain('/users/account-deletion/request');

  await press('Delete now');

  expect(mockedRequest).toHaveBeenCalledWith(
    expect.objectContaining({ url: '/users/account-deletion/request', data: { mode: 'immediate' } }),
  );
  expect(store.getState().accountDeletion.screen).toBe('deleted');
});

it('offers no cancellation once the server says the deadline passed', async () => {
  answerStatus = answer({ ...status('pending'), state: 'finalizing', can_cancel: false });
  await open();

  expect(screen.getByText('The deadline has passed')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Cancel deletion' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete now' })).toBeNull();
});

describe('a request whose answer was lost', () => {
  const offersNothingDestructive = () => {
    expect(screen.getByText('Couldn’t confirm the result')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel deletion' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete now' })).toBeNull();
  };

  it('stays open when the check fails too, whatever status was cached, until a check answers', async () => {
    const store = await open();
    answerCancel = lost;
    answerStatus = lost;

    await press('Cancel deletion');

    offersNothingDestructive();
    expect(store.getState().accountDeletion.unanswered).toBe('cancel');

    answerStatus = answer(status('pending'));
    await press('Check again');

    expect(store.getState().accountDeletion.unanswered).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel deletion' })).toBeTruthy();
    expect(urls().filter((url) => url === '/users/account-deletion/cancel')).toHaveLength(1);
  });

  it('keeps a lost Delete now open the same way, and follows a later deleted status to the receipt', async () => {
    const store = await open();
    answerRequest = lost;
    answerStatus = lost;

    await press('Delete now');
    await press('Delete now');

    offersNothingDestructive();
    expect(store.getState().accountDeletion.unanswered).toBe('immediate');

    answerStatus = answer(status('deleted'));
    await press('Check again');

    expect(store.getState().accountDeletion.screen).toBe('deleted');
    expect(urls().filter((url) => url === '/users/account-deletion/request')).toHaveLength(1);
  });

  it('settles a request a previous run left unanswered before offering anything', async () => {
    answerStatus = lost;
    const store = await open('cancel');

    offersNothingDestructive();

    answerStatus = answer({ ...status('pending'), state: 'finalizing', can_cancel: false });
    await press('Check again');

    expect(store.getState().accountDeletion.unanswered).toBeNull();
    expect(screen.getByText('The deadline has passed')).toBeTruthy();
    expect(urls()).not.toContain('/users/account-deletion/cancel');
  });
});
