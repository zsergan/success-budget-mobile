import type { ComponentType } from 'react';
import { Text } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Space } from '@api/dto';
import { createAppStore } from '@redux/Store';
import { spaceApi } from '@redux/state/space/api';
import { activateSpace, loseSpaceAccess } from '@redux/state/space/thunks';
import { ScreenNames, SpaceType } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import SpaceAccessLostScreen from './SpaceAccessLostScreen';

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: jest.fn(() => new Promise(() => {})) }),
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

const space = (id: number, name: string, type = SpaceType.GROUP): Space => ({
  id,
  name,
  type,
  currency: { id: 1, code: 'USD', name: 'US Dollar' },
  role: 'member',
  member_count: 2,
  created_at: '2026-01-01T00:00:00.000Z',
});

const stubOf = (name: string) => {
  const Stub = () => <Text>{`${name} opened`}</Text>;
  Stub.displayName = name;
  return Stub;
};

const open = async (spaces: Space[]) => {
  const store = createAppStore();
  store.dispatch(spaceApi.util.upsertQueryEntries([{ endpointName: 'getSpaces', arg: undefined, value: spaces }]));
  store.dispatch(spaceApi.endpoints.getSpaces.initiate());
  store.dispatch(activateSpace(10));
  store.dispatch(loseSpaceAccess(10));

  render(
    <Provider store={store}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen
            name={ScreenNames.SPACE_ACCESS_LOST_SCREEN}
            component={SpaceAccessLostScreen as ComponentType}
          />
          <Stack.Screen name={ScreenNames.CREATE_SPACE_SCREEN} component={stubOf('Create a space')} />
          <Stack.Screen name={ScreenNames.ACCEPT_INVITE_SCREEN} component={stubOf('Join a space')} />
        </Stack.Navigator>
      </NavigationContainer>
    </Provider>,
  );
  await act(() => jest.advanceTimersByTimeAsync(0));

  return store;
};

it('explains the loss and lets the user choose another space, which ends it', async () => {
  const store = await open([space(10, 'Family budget'), space(20, 'Personal', SpaceType.PERSONAL)]);

  expect(store.getState().space.currentSpaceId).toBeNull();
  expect(screen.getByText('You no longer have access to this space')).toBeTruthy();
  expect(screen.getByText(/The owner removed you from “Family budget”, or the space was deleted/)).toBeTruthy();

  fireEvent.press(screen.getByRole('button', { name: 'Switch space' }));
  expect(screen.queryByText('Family budget')).toBeNull();
  fireEvent.press(screen.getByText('Personal'));

  expect(store.getState().space).toMatchObject({ currentSpaceId: 20, lostSpace: null });
});

it('offers Create and Join when no other space is left', async () => {
  await open([space(10, 'Family budget')]);

  expect(screen.getByText('You no longer have access to “Family budget”')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Switch space' })).toBeNull();

  fireEvent.press(screen.getByRole('button', { name: 'Join a space' }));
  expect(screen.getByText('Join a space opened')).toBeTruthy();
});
