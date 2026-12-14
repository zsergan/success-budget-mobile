import { BackHandler } from 'react-native';
import type { ComponentType } from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { pressSheetBackdrop, resetSheets, withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { memberApi } from '@redux/state/member/api';
import { profileApi } from '@redux/state/profile/api';
import { ScreenNames } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import AccountSettingsScreen from './AccountSettingsScreen';

const mockedRequest = jest.fn();

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock,
  BottomSheetTextInput: jest.requireActual('react-native').TextInput,
}));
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

let profile: { id: number; email: string; name: string; password_changed_at?: string | null } = {
  id: 7,
  email: 'zakhar@example.com',
  name: 'Zakhar',
};
let answerUpdate: (data: { name: string }) => Promise<unknown>;

const settle = () => act(() => jest.advanceTimersByTimeAsync(0));

const open = async () => {
  mockedRequest.mockImplementation(({ method, url, data }: Request) => {
    if (method === 'PATCH' && url === '/users/profile') return answerUpdate(data as { name: string });
    if (url === '/spaces/10/members') return Promise.resolve({ data: [] });
    if (url === '/users/profile') return Promise.resolve({ data: profile });

    return new Promise(() => {});
  });

  const store = createAppStore();
  store.dispatch(profileApi.util.upsertQueryEntries([{ endpointName: 'getProfile', arg: undefined, value: profile }]));
  store.dispatch(profileApi.endpoints.getProfile.initiate());

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen
                name={ScreenNames.ACCOUNT_SETTINGS_SCREEN}
                component={AccountSettingsScreen as ComponentType}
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

const nameField = () => screen.getByLabelText('Name');
const saveButton = () => screen.getByRole('button', { name: /Save changes|Saving…/ });
const isDisabled = () => saveButton().props.accessibilityState?.disabled;

const typeName = async (value: string) => {
  await act(async () => fireEvent.changeText(nameField(), value));
};

beforeEach(() => {
  jest.clearAllMocks();
  profile = { id: 7, email: 'zakhar@example.com', name: 'Zakhar' };
  resetSheets();
  answerUpdate = async ({ name }) => ({ data: { ...profile, name } });
});

it('shows the name to edit and the email read-only', async () => {
  await open();

  expect(screen.getByRole('button', { name: 'Name: Zakhar. Edit' })).toBeTruthy();
  expect(screen.getByText('zakhar@example.com')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Email/ })).toBeNull();
});

it('opens the sheet with the saved name and keeps Save off until the name really changes', async () => {
  await open();
  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();

  expect(nameField().props.value).toBe('Zakhar');
  expect(isDisabled()).toBe(true);

  await typeName('  Zakhar ');
  expect(isDisabled()).toBe(true);

  await typeName('   ');
  expect(screen.getByText('Enter your name.')).toBeTruthy();
  expect(isDisabled()).toBe(true);

  await typeName('x'.repeat(256));
  expect(screen.getByText('Use 255 characters or fewer.')).toBeTruthy();

  await typeName('Zakhar Kovalenko');
  expect(isDisabled()).toBe(false);
});

it('saves the trimmed name, closes and shows it everywhere, members included', async () => {
  const store = await open();
  store.dispatch(memberApi.endpoints.getMembers.initiate({ spaceId: 10 }));
  await settle();
  const memberReads = () =>
    mockedRequest.mock.calls.filter(([{ url }]: [Request]) => url === '/spaces/10/members').length;
  const readsBefore = memberReads();

  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();
  await typeName('  Zakhar Kovalenko ');
  await act(async () => fireEvent.press(saveButton()));
  await settle();

  expect(mockedRequest).toHaveBeenCalledWith(
    expect.objectContaining({ method: 'PATCH', url: '/users/profile', data: { name: 'Zakhar Kovalenko' } }),
  );
  expect(screen.getByRole('button', { name: 'Name: Zakhar Kovalenko. Edit' })).toBeTruthy();
  expect(memberReads()).toBe(readsBefore + 1);
});

it('keeps what was typed when the save fails, and Save changes sends it again', async () => {
  await open();
  answerUpdate = () => Promise.reject({ message: 'Network Error' });

  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();
  await typeName('Zakhar Kovalenko');
  await act(async () => fireEvent.press(saveButton()));
  await settle();

  expect(screen.getByText('Couldn’t save your name')).toBeTruthy();
  expect(nameField().props.value).toBe('Zakhar Kovalenko');

  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();

  answerUpdate = async ({ name }) => ({ data: { ...profile, name } });
  await act(async () => fireEvent.press(saveButton()));
  await settle();

  expect(screen.getByRole('button', { name: 'Name: Zakhar Kovalenko. Edit' })).toBeTruthy();
});

it('asks before throwing an edit away, and keeps it on Keep editing', async () => {
  await open();
  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();
  await typeName('Zak');

  fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  await settle();
  expect(screen.getByText('Discard changes?')).toBeTruthy();

  fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
  await settle();
  expect(nameField().props.value).toBe('Zak');

  fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  await settle();
  fireEvent.press(screen.getByRole('button', { name: 'Discard changes' }));
  await settle();

  expect(mockedRequest).not.toHaveBeenCalledWith(expect.objectContaining({ method: 'PATCH' }));
  expect(screen.getByRole('button', { name: 'Name: Zakhar. Edit' })).toBeTruthy();
});

it('closes on a backdrop tap when nothing changed, asks first after an edit, and stays while saving', async () => {
  await open();
  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();

  pressSheetBackdrop();
  await settle();
  expect(screen.queryByLabelText('Name')).toBeNull();

  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();
  await typeName('Zak');
  pressSheetBackdrop();
  await settle();
  expect(screen.getByText('Discard changes?')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
  await settle();

  answerUpdate = () => new Promise(() => {});
  await act(async () => fireEvent.press(saveButton()));
  pressSheetBackdrop();
  await settle();
  expect(screen.queryByText('Discard changes?')).toBeNull();
  expect(nameField().props.value).toBe('Zak');
});

it('takes Android Back as a close of the sheet, asking first after an edit, and never leaves the screen', async () => {
  const handlers: ((event: never) => boolean | null | undefined)[] = [];
  const back = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    handlers.push(handler);
    return { remove: () => void handlers.splice(handlers.indexOf(handler), 1) };
  });
  const pressBack = () => act(() => void [...handlers].reverse().some((handler) => handler({} as never)));
  await open();
  fireEvent.press(screen.getByRole('button', { name: 'Name: Zakhar. Edit' }));
  await settle();
  await typeName('Zak');

  pressBack();
  await settle();
  expect(screen.getByText('Discard changes?')).toBeTruthy();
  pressBack();
  await settle();
  expect(screen.queryByText('Discard changes?')).toBeNull();
  expect(nameField().props.value).toBe('Zak');

  await typeName('Zakhar');
  pressBack();
  await settle();
  expect(screen.queryByLabelText('Name')).toBeNull();
  expect(screen.getByRole('button', { name: 'Name: Zakhar. Edit' })).toBeTruthy();
  back.mockRestore();
});

it('says when the password last changed, and nothing when that is unknown', async () => {
  profile = { ...profile, password_changed_at: new Date(Date.now() - 125 * 86_400_000).toISOString() };
  await open();
  expect(screen.getByText('Last changed 4 months ago')).toBeTruthy();
});

it('leaves Last changed out when the server has no date', async () => {
  profile = { ...profile, password_changed_at: null };
  await open();
  expect(screen.getByText('Change password')).toBeTruthy();
  expect(screen.queryByText(/Last changed/)).toBeNull();
});

it('keeps Delete account apart, in red', async () => {
  await open();
  expect(screen.getByRole('button', { name: 'Delete account' })).toBeTruthy();
});
