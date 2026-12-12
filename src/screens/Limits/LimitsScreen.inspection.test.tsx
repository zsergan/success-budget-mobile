import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BackHandler, Keyboard } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import type { GetLimitsResponse, LimitView, Space } from '@api/dto';
import { REFRESH_FAILED_TEXT } from '@components/RefreshBanner/RefreshBanner';
import {
  finishDismissals,
  holdDismissals,
  pressSheetBackdrop,
  resetSheets,
  swipeDownSheet,
  withSheetHost,
} from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { spaceTags } from '@redux/api/baseApi';
import { createAppStore } from '@redux/Store';
import { logoutMe } from '@redux/state/auth/thunks';
import { limitApi } from '@redux/state/limit/api';
import { withProfile } from '@redux/state/profile/fixtures';
import { spaceApi } from '@redux/state/space/api';
import { activateSpace } from '@redux/state/space/thunks';
import { AppColor, ScreenNames, SpaceType } from '@shared/enums';
import type { MainTabParamList } from '@shared/types';
import LimitsScreen from './LimitsScreen';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);

const mockedRequest = jest.fn();
jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');

jest.useFakeTimers({ now: new Date(2026, 8, 28, 12) });

const spaceOf = (id: number, name: string): Space => ({
  id,
  name,
  type: SpaceType.GROUP,
  currency: { id: 1, code: 'USD', name: 'US Dollar' },
  role: 'owner',
  member_count: 3,
  created_at: '2026-01-01T00:00:00.000Z',
});

const period = { time_zone: 'Europe/Berlin', start_date: '2026-09-01', end_date: '2026-09-30' };
const category = (id: number, name: string) => ({ id, name, icon: 'other', color: AppColor.SLATE });
const limitView = (
  id: number,
  name: string | null,
  categories: LimitView['categories'],
  amount = '700.00',
  spent = 200,
): LimitView => ({ id, name, amount, spent, in_percent: Math.round((spent / Number(amount)) * 100), categories });
const many = (count: number, from = 100) =>
  Array.from({ length: count }, (_, index) => category(from + index, `Category ${String(index + 1).padStart(2, '0')}`));

const GROCERY = limitView(3, null, [category(3, 'Grocery')], '700.00', 640);
const FUN = limitView(
  5,
  'Fun',
  [category(11, 'Subscriptions'), category(12, 'Cafe'), category(13, 'Gifts'), category(14, 'Entertainment')],
  '300.00',
  148,
);
const limitsOf = (...categories: LimitView[]): GetLimitsResponse => ({
  total: null,
  categories,
  over_allocation: null,
  period,
});

type Answer = GetLimitsResponse | Error;
let answers: Record<number, Answer>;

const isWrite = (method?: string) => method !== undefined && method !== 'GET' && method !== 'get';

const serve = () =>
  mockedRequest.mockImplementation(({ url, method }: { url: string; method?: string }) => {
    if (isWrite(method)) return Promise.resolve({ data: {} });
    const match = /\/spaces\/(\d+)\/limits$/.exec(url);
    if (!match) return Promise.resolve({ data: [] });

    const answer = answers[Number(match[1])];
    return answer instanceof Error
      ? Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'boom' } } })
      : Promise.resolve({ data: answer });
  });

const Tab = createBottomTabNavigator<MainTabParamList>();
const tabsRef = createNavigationContainerRef<MainTabParamList>();
const OtherTab = () => null;

// `inTabs`: Limits as a real tab beside another, so it can lose and regain focus.
const renderLimits = ({ inTabs = false } = {}) => {
  const store = createAppStore();
  withProfile(store);
  store.dispatch(
    spaceApi.util.upsertQueryEntries([
      { endpointName: 'getSpaces', arg: undefined, value: [spaceOf(1, 'Family budget'), spaceOf(2, 'Trip')] },
    ]),
  );
  store.dispatch(activateSpace(1));
  serve();

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer ref={tabsRef}>
            {inTabs ? (
              <Tab.Navigator initialRouteName={ScreenNames.LIMITS_TAB} screenOptions={{ headerShown: false }}>
                <Tab.Screen name={ScreenNames.LIMITS_TAB} component={LimitsScreen} />
                <Tab.Screen name={ScreenNames.HOME_TAB} component={OtherTab} />
              </Tab.Navigator>
            ) : (
              <LimitsScreen />
            )}
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );

  return store;
};

const settle = () => act(async () => jest.advanceTimersByTimeAsync(50));
const body = () => within(screen.getByTestId('limits-body'));
// The open sheet's title: the only heading besides the screen's own.
const sheetTitle = () => {
  const titles = screen.queryAllByRole('header').map((header) => header.props.children);
  return titles.find((title) => title !== 'Limits') ?? null;
};
const editor = () => screen.queryByLabelText('Limit scope');
const writes = () =>
  mockedRequest.mock.calls.filter(([request]: [{ method?: string }]) => isWrite(request.method)).length;
const refresh = async (store: ReturnType<typeof createAppStore>, spaceId = 1) => {
  act(() => {
    store.dispatch(limitApi.util.invalidateTags(spaceTags(spaceId, 'Limits')));
  });
  await settle();
};
const openCard = async (name: RegExp) => {
  fireEvent.press(body().getByRole('button', { name }));
  await settle();
};

beforeEach(() => {
  answers = { 1: limitsOf(GROCERY, FUN), 2: limitsOf(limitView(3, 'Trip food', [category(3, 'Meals')])) };
});

afterEach(() => {
  mockedRequest.mockReset();
  resetSheets();
  jest.restoreAllMocks();
});

describe('Limits cards', () => {
  it('write the count out, preview a group in display order and say what they open', async () => {
    answers[1] = limitsOf(GROCERY, FUN, limitView(7, 'Household', many(30)));
    renderLimits();
    await settle();

    expect(body().getByText('1 category')).toBeTruthy();
    expect(body().getByText('4 categories · Cafe, Entertainment +2 more')).toBeTruthy();
    expect(body().getByText('30 categories · Category 01, Category 02 +28 more')).toBeTruthy();
    expect(body().getByRole('button', { name: 'View Grocery limit. 1 category. $60 left · 91%' })).toBeTruthy();
    expect(body().getByRole('button', { name: 'View Fun limit. 4 categories. $152 left' })).toBeTruthy();
  });
});

describe('Limit inspection', () => {
  it('opens one read-only sheet for a category limit and for a group, without the editor or a write', async () => {
    renderLimits();
    await settle();

    await openCard(/^View Grocery limit/);

    expect(sheetTitle()).toBe('Grocery');
    expect(screen.getByText('Category limit · 1 category')).toBeTruthy();
    expect(screen.getByText('September 2026')).toBeTruthy();
    expect(screen.getByText('Category')).toBeTruthy();
    expect(editor()).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await settle();
    expect(sheetTitle()).toBeNull();

    await openCard(/^View Fun limit/);

    expect(screen.getByText('Group limit · 4 categories')).toBeTruthy();
    expect(screen.getByText('Categories in this limit')).toBeTruthy();
    const listed = ['Cafe', 'Entertainment', 'Gifts', 'Subscriptions'].map((name) => screen.getByText(name));
    expect(listed).toHaveLength(4);
    expect(screen.getByText('$148')).toBeTruthy();
    expect(screen.queryByLabelText('Search categories')).toBeNull();
    expect(editor()).toBeNull();
    expect(writes()).toBe(0);
  });

  it('lists every one of 30 categories once, searches them and offers Clear search on no match', async () => {
    answers[1] = limitsOf(limitView(7, 'Household', many(30)));
    renderLimits();
    await settle();
    await openCard(/^View Household limit/);

    for (let index = 1; index <= 30; index += 1) {
      expect(screen.getAllByText(`Category ${String(index).padStart(2, '0')}`)).toHaveLength(1);
    }
    expect(screen.getByText('30')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Search categories'), '  CATEGORY 1');
    expect(screen.getByText('10 of 30')).toBeTruthy();
    expect(screen.queryByText('Category 20')).toBeNull();
    expect(screen.getByText('Group limit · 30 categories')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Search categories'), 'gym');
    expect(screen.getByText('No category matches “gym”')).toBeTruthy();
    expect(screen.getByText('This limit still has 30 categories. Try another name.')).toBeTruthy();

    fireEvent.press(screen.getAllByRole('button', { name: 'Clear search' })[1]);
    expect(screen.getByText('30')).toBeTruthy();
    expect(screen.getByText('Category 30')).toBeTruthy();
  });

  it('offers search above 16 categories only', async () => {
    answers[1] = limitsOf(limitView(7, 'Sixteen', many(16)), limitView(8, 'Seventeen', many(17, 200)));
    renderLimits();
    await settle();

    await openCard(/^View Sixteen limit/);
    expect(screen.queryByLabelText('Search categories')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await settle();

    await openCard(/^View Seventeen limit/);
    expect(screen.getByLabelText('Search categories')).toBeTruthy();
  });

  it('keeps a query through a refresh that leaves 16 or fewer, and starts empty on the next opening', async () => {
    answers[1] = limitsOf(limitView(7, 'Household', many(20)));
    const store = renderLimits();
    await settle();
    await openCard(/^View Household limit/);

    fireEvent.changeText(screen.getByLabelText('Search categories'), 'category 0');
    expect(screen.getByText('9 of 20')).toBeTruthy();

    answers[1] = limitsOf(limitView(7, 'Household', many(12)));
    await refresh(store);

    expect(screen.getByLabelText('Search categories').props.value).toBe('category 0');
    expect(screen.getByText('9 of 12')).toBeTruthy();
    expect(screen.getByText('Group limit · 12 categories')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await settle();
    await openCard(/^View Household limit/);

    expect(screen.queryByLabelText('Search categories')).toBeNull();
    expect(screen.getByText('12')).toBeTruthy();
  });

  it('closes on a swipe, the backdrop and Android Back without asking or writing', async () => {
    let pressBack = () => {};
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      pressBack = () => handler({} as never);
      return { remove: () => {} };
    });
    renderLimits();
    await settle();

    await openCard(/^View Fun limit/);
    swipeDownSheet();
    await settle();
    expect(sheetTitle()).toBeNull();

    await openCard(/^View Fun limit/);
    pressSheetBackdrop();
    await settle();
    expect(sheetTitle()).toBeNull();

    await openCard(/^View Fun limit/);
    act(() => pressBack());
    await settle();
    expect(sheetTitle()).toBeNull();

    expect(editor()).toBeNull();
    expect(writes()).toBe(0);
  });
});

describe('Edit from inspection', () => {
  it('opens the editor for the latest version only once inspection has gone, and not twice', async () => {
    const store = renderLimits();
    await settle();
    await openCard(/^View Fun limit/);

    answers[1] = limitsOf(GROCERY, { ...FUN, name: 'Fun and games' });
    await refresh(store);
    expect(sheetTitle()).toBe('Fun and games');

    holdDismissals();
    fireEvent.press(screen.getByRole('button', { name: 'Edit limit' }));
    fireEvent.press(screen.getByRole('button', { name: 'Edit limit' }));
    await settle();
    expect(editor()).toBeNull();

    finishDismissals();
    await settle();

    expect(sheetTitle()).toBeNull();
    expect(editor()).toBeTruthy();
    expect(screen.getByText('Edit «Fun and games»')).toBeTruthy();
    expect(writes()).toBe(0);
  });

  it('leaves inspection closed under the editor, so the editor returns to the overview', async () => {
    renderLimits();
    await settle();
    await openCard(/^View Grocery limit/);

    fireEvent.press(screen.getByRole('button', { name: 'Edit limit' }));
    await settle();

    expect(editor()).toBeTruthy();
    expect(sheetTitle()).toBeNull();
    expect(screen.queryByText('Category limit · 1 category')).toBeNull();
  });

  it('drops a waiting edit when another limit is chosen first', async () => {
    renderLimits();
    await settle();
    await openCard(/^View Fun limit/);

    holdDismissals();
    fireEvent.press(screen.getByRole('button', { name: 'Edit limit' }));
    await settle();
    await openCard(/^View Grocery limit/);
    finishDismissals();
    await settle();

    expect(editor()).toBeNull();
    expect(sheetTitle()).toBe('Grocery');
  });

  it.each([
    ['a space switch', (store: ReturnType<typeof createAppStore>) => store.dispatch(activateSpace(2))],
    [
      'a logout',
      (store: ReturnType<typeof createAppStore>) => store.dispatch(logoutMe.fulfilled(undefined, 'logout', undefined)),
    ],
  ])('never opens the old limit after %s, even one with the same id', async (_, change) => {
    const store = renderLimits();
    await settle();
    await openCard(/^View Grocery limit/);

    holdDismissals();
    fireEvent.press(screen.getByRole('button', { name: 'Edit limit' }));
    await settle();
    act(() => {
      change(store);
    });
    await settle();
    finishDismissals();
    await settle();

    expect(editor()).toBeNull();
    expect(sheetTitle()).toBeNull();
  });
});

describe('A waiting edit and its context', () => {
  const leaveAndReturn = {
    space: async (store: ReturnType<typeof createAppStore>) => {
      act(() => {
        store.dispatch(activateSpace(2));
      });
      await settle();
      act(() => {
        store.dispatch(activateSpace(1));
      });
      await settle();
    },
    screen: async () => {
      act(() => tabsRef.navigate(ScreenNames.HOME_TAB));
      await settle();
      act(() => tabsRef.navigate(ScreenNames.LIMITS_TAB));
      await settle();
    },
  };

  const pressEdit = async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Edit limit' }));
    await settle();
  };

  const expectFreshEditToWork = async () => {
    await openCard(/^View Fun limit/);
    await pressEdit();

    expect(sheetTitle()).toBeNull();
    expect(screen.getAllByText('Edit «Fun»')).toHaveLength(1);
  };

  it.each(['space', 'screen'] as const)(
    'stays cancelled after leaving its %s and coming back before the sheet has gone',
    async (left) => {
      const store = renderLimits({ inTabs: true });
      await settle();
      await openCard(/^View Grocery limit/);

      holdDismissals();
      await pressEdit();
      await leaveAndReturn[left](store);
      finishDismissals();
      await settle();

      expect(editor()).toBeNull();
      expect(sheetTitle()).toBeNull();
      expect(writes()).toBe(0);

      await expectFreshEditToWork();
    },
  );

  it.each(['space', 'screen'] as const)(
    'stays cancelled when it left its %s while waiting for the keyboard to go',
    async (left) => {
      const removeListener = jest.fn();
      jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
      jest.spyOn(Keyboard, 'addListener').mockReturnValue({ remove: removeListener } as never);
      const store = renderLimits({ inTabs: true });
      await settle();
      await openCard(/^View Grocery limit/);

      holdDismissals();
      await pressEdit();
      await leaveAndReturn[left](store);
      expect(removeListener).toHaveBeenCalled();

      await act(async () => jest.advanceTimersByTimeAsync(1000));
      finishDismissals();
      await settle();

      expect(editor()).toBeNull();
      expect(sheetTitle()).toBeNull();
    },
  );

  it('stops waiting for the keyboard once the screen has gone', async () => {
    const removeListener = jest.fn();
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
    jest.spyOn(Keyboard, 'addListener').mockReturnValue({ remove: removeListener } as never);
    renderLimits();
    await settle();
    await openCard(/^View Grocery limit/);

    await pressEdit();
    screen.unmount();

    expect(removeListener).toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTimeAsync(1000));
  });
});

describe('Inspection and the limits query', () => {
  it('follows a successful refresh: renamed and removed categories, a group that became one category', async () => {
    const store = renderLimits();
    await settle();
    await openCard(/^View Fun limit/);

    answers[1] = limitsOf(GROCERY, {
      ...FUN,
      categories: [category(11, 'Streaming'), category(12, 'Cafe'), category(13, 'Gifts')],
    });
    await refresh(store);
    expect(screen.getByText('Group limit · 3 categories')).toBeTruthy();
    expect(screen.getByText('Streaming')).toBeTruthy();
    expect(screen.queryByText('Subscriptions')).toBeNull();
    expect(screen.queryByText('Entertainment')).toBeNull();

    answers[1] = limitsOf(GROCERY, { ...FUN, categories: [category(12, 'Cafe')] });
    await refresh(store);
    expect(screen.getByText('Category limit · 1 category')).toBeTruthy();
  });

  it.each([
    ['deleted', () => limitsOf(GROCERY)],
    ['turned into the monthly total', () => ({ ...limitsOf(GROCERY), total: { ...FUN, categories: [] } })],
  ])('closes once a successful refresh says the limit was %s', async (_, next) => {
    const store = renderLimits();
    await settle();
    await openCard(/^View Fun limit/);

    answers[1] = next();
    await refresh(store);

    expect(sheetTitle()).toBeNull();
    expect(editor()).toBeNull();
  });

  it('keeps the last values under the refresh banner after a failed refresh, and retries from the sheet', async () => {
    const store = renderLimits();
    await settle();
    await openCard(/^View Fun limit/);

    answers[1] = new Error('offline');
    await refresh(store);

    expect(sheetTitle()).toBe('Fun');
    expect(screen.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
    expect(screen.getByText('$148')).toBeTruthy();
    expect(screen.getByText('Cafe')).toBeTruthy();
    expect(screen.queryByText('$0')).toBeNull();

    answers[1] = limitsOf(GROCERY, { ...FUN, spent: 160 });
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await settle();

    expect(screen.queryByText(REFRESH_FAILED_TEXT)).toBeNull();
    expect(screen.getByText('$160')).toBeTruthy();
  });

  it('does not show the banner on the overview when inspection is closed', async () => {
    const store = renderLimits();
    await settle();

    answers[1] = new Error('offline');
    await refresh(store);

    expect(screen.queryByText(REFRESH_FAILED_TEXT)).toBeNull();
    expect(body().getByText('Fun')).toBeTruthy();
  });
});
