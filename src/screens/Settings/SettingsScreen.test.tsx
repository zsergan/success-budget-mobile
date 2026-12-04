import type { ComponentType } from 'react';
import { Text } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Space } from '@api/dto';
import { withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { categoryApi } from '@redux/state/category/api';
import { profileApi } from '@redux/state/profile/api';
import { spaceApi } from '@redux/state/space/api';
import { activateSpace } from '@redux/state/space/thunks';
import { ScreenNames, SpaceType } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import SettingsScreen from './SettingsScreen';

const mockedRequest = jest.fn();

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');
jest.mock('expo-application', () => ({
  applicationId: 'com.zsergan.successbudget',
  nativeApplicationVersion: '1.0.0',
  nativeBuildVersion: '42',
}));
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);

jest.useFakeTimers();

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const destinations = [
  ScreenNames.ACCOUNT_SETTINGS_SCREEN,
  ScreenNames.MEMBERS_SCREEN,
  ScreenNames.CATEGORIES_SCREEN,
  ScreenNames.CREATE_SPACE_SCREEN,
  ScreenNames.ACCEPT_INVITE_SCREEN,
] as const;

const stubOf = (name: string) => {
  const Stub = () => <Text>{`${name} opened`}</Text>;
  Stub.displayName = name;

  return Stub;
};

const space = (overrides: Partial<Space> = {}): Space => ({
  id: 10,
  name: 'Family budget',
  type: SpaceType.GROUP,
  currency: { id: 1, code: 'USD', name: 'US Dollar' },
  role: 'owner',
  member_count: 3,
  created_at: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const open = async ({
  current = space(),
  categories = 'loaded',
}: { current?: Space; categories?: 'loaded' | 'loading' | 'failed' } = {}) => {
  mockedRequest.mockImplementation(({ url }: { url: string }) => {
    if (url.endsWith('/categories') && categories === 'failed') {
      return Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'x' } } });
    }

    return new Promise(() => {});
  });

  const store = createAppStore();
  store.dispatch(
    profileApi.util.upsertQueryEntries([
      { endpointName: 'getProfile', arg: undefined, value: { id: 7, email: 'zakhar@example.com', name: 'Zakhar' } },
    ]),
  );
  store.dispatch(spaceApi.util.upsertQueryEntries([{ endpointName: 'getSpaces', arg: undefined, value: [current] }]));
  store.dispatch(spaceApi.endpoints.getSpaces.initiate());
  store.dispatch(activateSpace(current.id));
  if (categories === 'loaded') {
    store.dispatch(
      categoryApi.util.upsertQueryEntries([
        {
          endpointName: 'getCategories',
          arg: { spaceId: current.id },
          value: { incomes: [], expenses: new Array(21).fill({}), archived: new Array(3).fill({}) },
        },
      ]),
    );
  }

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer ref={navigationRef}>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name={ScreenNames.HOME_SCREEN} component={SettingsScreen as ComponentType} />
              {destinations.map((name) => (
                <Stack.Screen key={name} name={name} component={stubOf(name)} />
              ))}
            </Stack.Navigator>
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );
  await act(() => jest.advanceTimersByTimeAsync(0));

  return store;
};

beforeEach(() => jest.clearAllMocks());

it('shows the account, the current space and the installed build', async () => {
  await open();

  expect(screen.getByText('Profile')).toBeTruthy();
  expect(screen.getByLabelText('Manage account: Zakhar, zakhar@example.com')).toBeTruthy();
  expect(screen.getByText('Members · 3 people')).toBeTruthy();
  expect(screen.getByText('21 active · 3 archived')).toBeTruthy();
  expect(screen.getByLabelText('Space currency: US Dollar. Change')).toBeTruthy();
  expect(screen.getByText('Success Budget 1.0.0 · build 42')).toBeTruthy();
  expect(screen.queryByText('Limit alerts')).toBeNull();
  expect(screen.queryByText('Delete account')).toBeNull();
});

it.each([
  ['Manage account: Zakhar, zakhar@example.com', ScreenNames.ACCOUNT_SETTINGS_SCREEN],
  ['Family budget, members: 3 people. Open members', ScreenNames.MEMBERS_SCREEN],
  ['Categories', ScreenNames.CATEGORIES_SCREEN],
  ['Create new space', ScreenNames.CREATE_SPACE_SCREEN],
  ['Join a space', ScreenNames.ACCEPT_INVITE_SCREEN],
])('%s opens its screen', async (label, destination) => {
  await open();

  fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }));

  expect(screen.getByText(`${destination} opened`)).toBeTruthy();
});

it('says Only you for a space with one member, shared or personal', async () => {
  await open({ current: space({ member_count: 1 }) });
  expect(screen.getByText('Members · Only you')).toBeTruthy();
});

it('never shows a count it has not loaded as zero', async () => {
  await open({ categories: 'loading' });
  expect(screen.getByText('Loading…')).toBeTruthy();
});

it('says the count is unavailable when it could not be loaded', async () => {
  await open({ categories: 'failed' });
  expect(screen.getByText('Count unavailable')).toBeTruthy();
});

it('lets a member see the currency without changing it', async () => {
  await open({ current: space({ role: 'member' }) });

  expect(screen.getByText('Only the owner can change it')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Space currency/ })).toBeNull();
});

it('asks before logging out', async () => {
  const store = await open();

  fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
  expect(screen.getByText('Log out of your account?')).toBeTruthy();
  expect(store.getState().auth.isSignedIn).toBe(false);
});
