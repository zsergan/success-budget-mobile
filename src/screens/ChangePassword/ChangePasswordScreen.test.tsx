import type { ComponentType } from 'react';
import { Provider } from 'react-redux';
import NetInfo from '@react-native-community/netinfo';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { resetSheets, withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { loginMe } from '@redux/state/auth/thunks';
import { profileApi } from '@redux/state/profile/api';
import { ScreenNames } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import ChangePasswordScreen from './ChangePasswordScreen';

const mockedRequest = jest.fn();

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');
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
  data?: unknown;
}

type Answer = () => Promise<unknown>;
const ok = (): Promise<unknown> => Promise.resolve({ data: null });
const refused =
  (status: number, code: string, headers: Record<string, string> = {}): Answer =>
  () =>
    Promise.reject({ response: { status, data: { statusCode: status, code, message: code }, headers } });
const lost: Answer = () => Promise.reject({ message: 'Network Error' });

let answerChange: Answer;
let answerProfile: Answer;

const settle = () => act(() => jest.advanceTimersByTimeAsync(0));

const open = async () => {
  mockedRequest.mockImplementation(({ method, url }: Request) => {
    if (method === 'POST' && url === '/users/password-change') return answerChange();
    if (url === '/users/profile') return answerProfile();

    return new Promise(() => {});
  });

  const store = createAppStore();
  store.dispatch(loginMe.fulfilled('token', 'login', { email: 'zakhar@example.com', password: 'old-pass1' }));
  store.dispatch(
    profileApi.util.upsertQueryEntries([
      { endpointName: 'getProfile', arg: undefined, value: { id: 7, email: 'zakhar@example.com', name: 'Zakhar' } },
    ]),
  );

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen
                name={ScreenNames.CHANGE_PASSWORD_SCREEN}
                component={ChangePasswordScreen as ComponentType}
              />
            </Stack.Navigator>
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );
  await settle();

  return store;
};

const fill = async (current: string, next: string, confirm = next) => {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText('Current password'), current);
    fireEvent.changeText(screen.getByLabelText('New password'), next);
    fireEvent.changeText(screen.getByLabelText('Confirm new password'), confirm);
  });
};

const save = async () => {
  await act(async () => fireEvent.press(screen.getByRole('button', { name: /Save new password|Saving…/ })));
  await settle();
};

const changesSent = () =>
  mockedRequest.mock.calls.filter(([{ url }]: [Request]) => url === '/users/password-change').map(([{ data }]) => data);

beforeEach(() => {
  jest.clearAllMocks();
  resetSheets();
  answerChange = ok;
  answerProfile = () => Promise.resolve({ data: { id: 7, email: 'zakhar@example.com', name: 'Zakhar' } });
});

it('checks the new password by the backend’s rules but not the current one', async () => {
  await open();

  await fill('abc', 'sunny', '');
  await save();
  expect(screen.getByText('Too weak. Add what’s missing below.')).toBeTruthy();

  await fill('abc', `${'é'.repeat(36)}a1`);
  await save();
  expect(screen.getByText('Too long. Use a shorter password.')).toBeTruthy();

  await fill('abc', 'sunny2026', 'sunny2062');
  await save();
  expect(screen.getByText('Passwords don’t match.')).toBeTruthy();
  expect(changesSent()).toEqual([]);

  await fill(' old ', ' sunny2026 ');
  await save();
  expect(changesSent()).toEqual([{ current_password: ' old ', new_password: ' sunny2026 ' }]);
});

it('signs out after a confirmed change and opens Sign In with the address and the news', async () => {
  const store = await open();

  await fill('old-pass1', 'sunny2026');
  await save();

  expect(store.getState().auth.isSignedIn).toBe(false);
  expect(store.getState().auth.signInNotice).toEqual({ email: 'zakhar@example.com', kind: 'passwordChanged' });
});

it('keeps the session and says so beside the field when the current password is wrong', async () => {
  const store = await open();
  answerChange = refused(400, 'CURRENT_PASSWORD_INVALID');

  await fill('wrong-one', 'sunny2026');
  await save();

  expect(screen.getByText('That’s not your current password.')).toBeTruthy();
  expect(screen.getByLabelText('Current password').props.value).toBe('');
  expect(screen.getByLabelText('New password').props.value).toBe('sunny2026');
  expect(store.getState().auth.isSignedIn).toBe(true);
});

it('pauses Save for the server’s Retry-After', async () => {
  await open();
  answerChange = refused(429, 'PASSWORD_ATTEMPTS_RATE_LIMITED', { 'retry-after': '272' });

  await fill('old-pass1', 'sunny2026');
  await save();

  expect(screen.getByText('Password checks are paused for a few minutes. Try again in 4:32.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Save new password' }).props.accessibilityState?.disabled).toBe(true);
});

it('sends nothing while the device is confirmed offline, and keeps everything typed', async () => {
  await open();
  jest.mocked(NetInfo.fetch).mockResolvedValueOnce({ isConnected: false } as never);

  await fill('old-pass1', 'sunny2026');
  await save();

  expect(screen.getByText('Couldn’t reach the server')).toBeTruthy();
  expect(changesSent()).toEqual([]);
  expect(screen.getByLabelText('New password').props.value).toBe('sunny2026');
});

describe('a lost answer', () => {
  const profileReads = () =>
    mockedRequest.mock.calls.filter(([{ method, url }]: [Request]) => url === '/users/profile' && method !== 'PATCH');

  it('opens Sign In with the address and the unconfirmed notice, asking nothing else first', async () => {
    const store = await open();
    answerChange = lost;
    const readsBefore = profileReads().length;

    await fill('old-pass1', 'sunny2026');
    await save();

    // The session still answers, yet the change may have committed: the profile is never read to decide.
    expect(profileReads()).toHaveLength(readsBefore);
    expect(store.getState().auth.isSignedIn).toBe(false);
    expect(store.getState().auth.signInNotice).toEqual({ email: 'zakhar@example.com', kind: 'passwordUnconfirmed' });
    expect(changesSent()).toHaveLength(1);
  });

  it('keeps no password typed: the fields are emptied and none reaches the state', async () => {
    const store = await open();
    answerChange = lost;

    await fill('old-pass1', 'sunny2026');
    await save();

    expect(screen.getByLabelText('Current password').props.value).toBe('');
    expect(screen.getByLabelText('New password').props.value).toBe('');
    expect(screen.getByLabelText('Confirm new password').props.value).toBe('');
    const state = JSON.stringify(store.getState());
    expect(state).not.toContain('sunny2026');
    expect(state).not.toContain('old-pass1');
  });
});

it('asks before leaving for recovery, then opens it with the address', async () => {
  const store = await open();

  fireEvent.press(screen.getByText('Forgot your current password?'));
  await settle();
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Reset password' })));
  await settle();

  expect(store.getState().auth.isSignedIn).toBe(false);
  expect(store.getState().auth.signInNotice).toEqual({ email: 'zakhar@example.com', kind: 'recovery' });
});
