import type { ComponentType } from 'react';
import { Provider } from 'react-redux';
import NetInfo from '@react-native-community/netinfo';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { AccountDeletionStatus } from '@api/dto';
import { resetSheets, withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { loginMe } from '@redux/state/auth/thunks';
import { profileApi } from '@redux/state/profile/api';
import { ScreenNames } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import DeleteAccountScreen from './DeleteAccountScreen';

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
const refused =
  (statusCode: number, code: string): Answer =>
  () =>
    Promise.reject({ response: { status: statusCode, data: { statusCode, code, message: code } } });
const lost: Answer = () => Promise.reject({ message: 'Network Error' });

let answerSession: Answer;
let answerRequest: Answer;
let answerStatus: Answer;

const settle = () => act(() => jest.advanceTimersByTimeAsync(0));

const open = async () => {
  mockedRequest.mockImplementation(({ url }: Request) => {
    if (url === '/users/account-deletion/session') return answerSession();
    if (url === '/users/account-deletion/request') return answerRequest();
    if (url === '/users/account-deletion/status') return answerStatus();

    return new Promise(() => {});
  });

  const store = createAppStore();
  store.dispatch(loginMe.fulfilled('access', 'login', { email: 'anna@example.com', password: 'password1' }));
  store.dispatch(
    profileApi.util.upsertQueryEntries([
      { endpointName: 'getProfile', arg: undefined, value: { id: 7, email: 'anna@example.com', name: 'Anna' } },
    ]),
  );
  store.dispatch(profileApi.endpoints.getProfile.initiate());

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name={ScreenNames.DELETE_ACCOUNT_SCREEN} component={DeleteAccountScreen as ComponentType} />
            </Stack.Navigator>
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );
  await settle();

  return store;
};

const continueButton = () => screen.getByRole('button', { name: /^Continue|Checking…/ });
const choose = (label: 'Delete in 7 days' | 'Delete now') =>
  fireEvent.press(screen.getByRole('radio', { name: label }));
const typePassword = async (password: string) => {
  await act(async () => fireEvent.changeText(screen.getByLabelText('Current password'), password));
};
const press = async (name: string | RegExp) => {
  await act(async () => fireEvent.press(screen.getByRole('button', { name })));
  await settle();
};
const urls = () => mockedRequest.mock.calls.map(([{ url }]: [Request]) => url);

beforeEach(() => {
  jest.clearAllMocks();
  resetSheets();
  answerSession = () =>
    answer({
      deletion_token: 'adt_secret',
      expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
      status: status('active'),
    })();
  answerRequest = answer(status('pending'));
  answerStatus = answer(status('pending'));
});

it('asks for a choice and the password before Continue', async () => {
  await open();

  expect(screen.getByText('Spaces only you use')).toBeTruthy();
  expect(continueButton().props.accessibilityState?.disabled).toBe(true);

  choose('Delete in 7 days');
  expect(continueButton().props.accessibilityState?.disabled).toBe(true);

  await typePassword(' secret ');
  expect(continueButton().props.accessibilityState?.disabled).toBe(false);
  expect(screen.getByRole('radio', { name: 'Delete in 7 days, selected' })).toBeTruthy();
});

it('keeps the choice and the session after a wrong password, clearing only the password', async () => {
  const store = await open();
  answerSession = refused(400, 'INVALID_CREDENTIALS');

  choose('Delete now');
  await typePassword('wrong');
  await press(/^Continue/);

  expect(screen.getByText('That’s not your current password.')).toBeTruthy();
  expect(screen.getByLabelText('Current password').props.value).toBe('');
  expect(screen.getByRole('radio', { name: 'Delete now, selected' })).toBeTruthy();
  expect(store.getState().auth.isSignedIn).toBe(true);
  expect(store.getState().accountDeletion.credential).toBeNull();
});

it('schedules only after the final confirmation, then hands over to deletion management', async () => {
  const store = await open();

  choose('Delete in 7 days');
  await typePassword('password1');
  await press(/^Continue/);

  expect(screen.getByText('Schedule deletion?')).toBeTruthy();
  expect(urls()).not.toContain('/users/account-deletion/request');

  await press('Schedule deletion');

  expect(mockedRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      url: '/users/account-deletion/request',
      data: { mode: 'seven_days' },
      credential: 'deletion',
    }),
  );
  expect(store.getState().accountDeletion).toMatchObject({ screen: 'pending', entry: 'scheduled' });
  expect(store.getState().auth.isSignedIn).toBe(false);
});

it('deletes now and shows the receipt, signed out with the account forgotten', async () => {
  const store = await open();
  answerRequest = answer(status('deleted'));

  choose('Delete now');
  await typePassword('password1');
  await press(/^Continue/);
  expect(screen.getByText('Delete your account now?')).toBeTruthy();

  await press('Delete now');

  expect(store.getState().accountDeletion).toMatchObject({ screen: 'deleted', credential: null });
  expect(store.getState().auth.isSignedIn).toBe(false);
});

it('reads the status after a lost answer instead of sending again', async () => {
  const store = await open();
  answerRequest = lost;

  choose('Delete in 7 days');
  await typePassword('password1');
  await press(/^Continue/);
  await press('Schedule deletion');

  expect(urls().filter((url) => url === '/users/account-deletion/request')).toHaveLength(1);
  expect(urls()).toContain('/users/account-deletion/status');
  expect(store.getState().accountDeletion.screen).toBe('pending');
});

it('offers Check again, never another request, when the status cannot be read either', async () => {
  const store = await open();
  answerRequest = lost;
  answerStatus = lost;

  choose('Delete in 7 days');
  await typePassword('password1');
  await press(/^Continue/);
  await press('Schedule deletion');

  expect(screen.getByText(/Couldn’t confirm the result/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Schedule deletion' })).toBeNull();

  answerStatus = answer(status('active'));
  await press('Check again');

  expect(screen.getByText(/Deletion didn’t go through/)).toBeTruthy();
  expect(urls().filter((url) => url === '/users/account-deletion/request')).toHaveLength(1);
  expect(store.getState().auth.isSignedIn).toBe(true);
});

it('sends nothing while confirmed offline', async () => {
  await open();
  jest.mocked(NetInfo.fetch).mockResolvedValueOnce({ isConnected: false } as never);

  choose('Delete in 7 days');
  await typePassword('password1');
  await press(/^Continue/);

  expect(screen.getByText('Couldn’t reach the server')).toBeTruthy();
  expect(urls()).not.toContain('/users/account-deletion/session');
});

it('Back from the confirmation ends the deletion session and asks for the password again', async () => {
  const store = await open();

  choose('Delete in 7 days');
  await typePassword('password1');
  await press(/^Continue/);
  await act(async () => fireEvent.press(screen.getAllByRole('button', { name: 'Back' }).at(-1)!));
  await settle();

  expect(screen.queryByText('Schedule deletion?')).toBeNull();
  expect(store.getState().accountDeletion.credential).toBeNull();
  expect(screen.getByLabelText('Current password').props.value).toBe('');
  expect(urls()).not.toContain('/users/account-deletion/request');
});
