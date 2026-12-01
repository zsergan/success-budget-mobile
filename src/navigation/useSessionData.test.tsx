import type { ReactNode } from 'react';
import type { AppStateStatus } from 'react-native';
import { AppState, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Provider } from 'react-redux';
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import type { Space } from '@api/dto';
import { useSpaceRefresh } from '@hooks';
import { logoutMe } from '@redux/state/auth/thunks';
import { selectProfileId } from '@redux/state/profile/selectors';
import { retryLaunch, runLaunch } from '@redux/state/launch/thunks';
import { selectCurrentSpaceCurrencyCode, selectSpacesResult } from '@redux/state/space/selectors';
import { SPACE_REFRESH_AFTER_MS } from '@redux/state/space/thunks';
import { createAppStore } from '@redux/Store';
import { SpaceType } from '@shared/enums';
import useSessionData from './useSessionData';

const mockedRequest = jest.fn();

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');
jest.mock('expo-font', () => ({ loadAsync: jest.fn(() => Promise.resolve()) }));

jest.useFakeTimers();

let spacesFail = true;
let spaces: Space[] = [];
let holdSpaces: Promise<void> | null = null;
const appStateListeners = new Set<(state: AppStateStatus) => void>();

const USD = { id: 1, code: 'USD', name: 'US dollar' };
const EUR = { id: 2, code: 'EUR', name: 'Euro' };

const family = (currency: Space['currency']): Space => ({
  id: 1,
  name: 'Family',
  type: SpaceType.GROUP,
  currency,
  created_at: '2026-01-01T00:00:00.000Z',
  role: 'member',
  member_count: 2,
});

const changeAppState = (...states: AppStateStatus[]) =>
  act(async () => {
    states.forEach((state) => appStateListeners.forEach((listener) => listener(state)));
    await jest.advanceTimersByTimeAsync(50);
  });

const requestsOf = (url: string) => mockedRequest.mock.calls.filter(([config]) => config.url === url).length;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  spacesFail = true;
  spaces = [];
  holdSpaces = null;
  appStateListeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.add(listener as (state: AppStateStatus) => void);
    return { remove: () => appStateListeners.delete(listener as never) } as never;
  });
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue('a-token');
  mockedRequest.mockImplementation(({ url }: { url: string }) => {
    if (url === '/users/profile') return Promise.resolve({ data: { id: 1, email: 'me@example.com', name: 'Me' } });
    if (url === '/spaces' && spacesFail)
      return Promise.reject({
        response: { status: 500, data: { statusCode: 500, message: 'boom', path: '', timestamp: '' } },
      });
    if (url === '/spaces') {
      const data = [...spaces];
      return (holdSpaces ?? Promise.resolve()).then(() => ({ data }));
    }
    if (url === '/spaces/1/categories') return Promise.resolve({ data: { incomes: [], expenses: [], archived: [] } });

    return Promise.resolve({ data: [] });
  });
});

afterEach(() => jest.restoreAllMocks());

it('keeps the checked profile through a long wait on a failure, so a retry does not load it as a new user', async () => {
  const store = createAppStore();
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  const { unmount } = renderHook(() => useSessionData(), { wrapper });

  await act(() => store.dispatch(runLaunch()));
  expect(store.getState().launch.phase).toBe('failed');

  // Well past the cache's 60 s for data nobody subscribes to.
  await act(() => jest.advanceTimersByTimeAsync(120_000));
  expect(selectProfileId(store.getState())).toBe(1);

  spacesFail = false;
  await act(async () => {
    store.dispatch(retryLaunch());
    await jest.advanceTimersByTimeAsync(0);
  });

  expect(store.getState().launch.phase).toBe('ready');
  expect(mockedRequest.mock.calls.filter(([config]) => config.url === '/users/profile')).toHaveLength(1);

  unmount();
});

describe('the spaces on a return to the app', () => {
  const openApp = async () => {
    spacesFail = false;
    spaces = [family(USD)];
    const store = createAppStore();
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { unmount } = renderHook(() => useSessionData(), { wrapper });
    await act(() => store.dispatch(runLaunch()));
    await act(() => jest.advanceTimersByTimeAsync(50));
    mockedRequest.mockClear();

    return { store, unmount, currency: () => selectCurrentSpaceCurrencyCode(store.getState()) };
  };

  it('finds a currency the owner changed elsewhere, with one request', async () => {
    const { currency, unmount } = await openApp();
    expect(currency()).toBe('USD');

    spaces = [family(EUR)];
    await changeAppState('inactive', 'background', 'active');

    expect(currency()).toBe('EUR');
    expect(requestsOf('/spaces')).toBe(1);

    await changeAppState('background', 'active');
    expect(requestsOf('/spaces')).toBe(2);

    unmount();
  });

  it('asks for nothing while time passes or after the app was only inactive', async () => {
    const { unmount } = await openApp();

    await changeAppState('inactive', 'active');
    await act(() => jest.advanceTimersByTimeAsync(10 * 60_000));
    await changeAppState('inactive', 'active');

    expect(requestsOf('/spaces')).toBe(0);

    unmount();
  });

  it('asks for nothing as screens come into focus, though their own data reloads', async () => {
    spacesFail = false;
    spaces = [family(USD)];
    const store = createAppStore();
    const Tab = createBottomTabNavigator();
    const Screen = () => {
      useSpaceRefresh();
      return <Text>Screen</Text>;
    };
    const App = () => {
      useSessionData();
      return (
        <NavigationContainer>
          <Tab.Navigator>
            <Tab.Screen name="One" component={Screen} />
            <Tab.Screen name="Two" component={Screen} />
          </Tab.Navigator>
        </NavigationContainer>
      );
    };
    const { unmount } = render(
      <Provider store={store}>
        <App />
      </Provider>,
    );
    await act(() => store.dispatch(runLaunch()));
    await act(() => jest.advanceTimersByTimeAsync(50));
    mockedRequest.mockClear();

    for (const tab of ['Two', 'One', 'Two']) {
      await act(() => jest.advanceTimersByTimeAsync(SPACE_REFRESH_AFTER_MS + 1));
      fireEvent.press(screen.getByRole('button', { name: tab }));
      await act(() => jest.advanceTimersByTimeAsync(50));
    }

    expect(requestsOf('/spaces/1/categories')).toBeGreaterThan(0);
    expect(requestsOf('/spaces')).toBe(0);

    unmount();
  });

  it('keeps the space and its currency through a failed refresh, and recovers on the next return', async () => {
    const { store, currency, unmount } = await openApp();

    spaces = [family(EUR)];
    spacesFail = true;
    await changeAppState('background', 'active');

    expect(selectSpacesResult(store.getState()).isError).toBe(true);
    expect(currency()).toBe('USD');
    expect(store.getState().space.currentSpaceId).toBe(1);

    spacesFail = false;
    await changeAppState('background', 'active');
    expect(currency()).toBe('EUR');

    unmount();
  });

  it('joins a request already under way', async () => {
    const { unmount } = await openApp();
    let release: () => void = () => {};
    holdSpaces = new Promise((resolve) => (release = resolve));

    await changeAppState('background', 'active');
    await changeAppState('background', 'active');
    expect(requestsOf('/spaces')).toBe(1);

    await act(async () => release());
    unmount();
  });

  it('asks for nothing while the launch runs or has failed', async () => {
    const store = createAppStore();
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { unmount } = renderHook(() => useSessionData(), { wrapper });

    let releaseProfile: () => void = () => {};
    const answer = mockedRequest.getMockImplementation()!;
    mockedRequest.mockImplementation((config) =>
      config.url === '/users/profile'
        ? new Promise<void>((resolve) => (releaseProfile = resolve)).then(() => answer(config))
        : answer(config),
    );
    let launch: Promise<void> = Promise.resolve();
    await act(async () => {
      launch = store.dispatch(runLaunch());
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(store.getState().launch.phase).toBe('running');
    await changeAppState('background', 'active');
    expect(requestsOf('/spaces')).toBe(0);

    await act(async () => {
      releaseProfile();
      await launch;
    });
    expect(store.getState().launch.phase).toBe('failed');
    expect(requestsOf('/spaces')).toBe(1);
    await changeAppState('background', 'active');
    expect(requestsOf('/spaces')).toBe(1);

    unmount();
  });

  it('asks for nothing while the launch still reads the saved space, its spaces already loaded', async () => {
    spacesFail = false;
    spaces = [family(USD)];
    const store = createAppStore();
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    const { unmount } = renderHook(() => useSessionData(), { wrapper });
    let releaseSaved: () => void = () => {};
    jest
      .mocked(AsyncStorage.getItem)
      .mockReturnValueOnce(new Promise((resolve) => (releaseSaved = () => resolve(null))));

    let launch: Promise<void> = Promise.resolve();
    await act(async () => {
      launch = store.dispatch(runLaunch());
      await jest.advanceTimersByTimeAsync(50);
    });
    expect(store.getState().launch.phase).toBe('running');
    expect(selectSpacesResult(store.getState()).data).toHaveLength(1);

    await changeAppState('background', 'active');
    expect(requestsOf('/spaces')).toBe(1);

    await act(async () => {
      releaseSaved();
      await launch;
    });
    expect(store.getState().launch.phase).toBe('ready');

    unmount();
  });

  it('lets no refresh through a sign-out, nor starts one after it', async () => {
    const { store, unmount } = await openApp();
    let release: () => void = () => {};
    holdSpaces = new Promise((resolve) => (release = resolve));
    await changeAppState('background', 'active');

    await act(async () => void (await store.dispatch(logoutMe())));
    await act(async () => release());
    expect(selectSpacesResult(store.getState()).data).toBeUndefined();

    mockedRequest.mockClear();
    await changeAppState('background', 'active');
    expect(mockedRequest).not.toHaveBeenCalled();

    unmount();
  });

  it('stops listening once unmounted', async () => {
    const { unmount } = await openApp();

    unmount();

    expect(appStateListeners.size).toBe(0);
  });
});
