import type { ReactNode, Ref } from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import { bindTestSession } from '@api/testing';
import type { GetLimitsResponse, LimitView, Space } from '@api/dto';
import { withSheetHost } from '@components/ConfirmationSheet/testing';
import { RefreshBanner } from '@components';
import { REFRESH_FAILED_TEXT } from '@components/RefreshBanner/RefreshBanner';
import { toastCount, withToasts } from '@components/Toast/testing';
import { logoutMe } from '@redux/state/auth/thunks';
import { baseApi, spaceTags } from '@redux/api/baseApi';
import { REFRESH_COOLDOWN_MS } from '@hooks/useScreenRefresh';
import { createAppStore } from '@redux/Store';
import { withProfile } from '@redux/state/profile/fixtures';
import { spaceApi } from '@redux/state/space/api';
import { selectCurrentSpaceCurrencyCode } from '@redux/state/space/selectors';
import { activateSpace } from '@redux/state/space/thunks';
import { feedDto, transactionDto } from '@redux/state/transaction/fixtures';
import { STATS_FIXTURES } from '@screens/Stats/fixtures/statsFixtures';
import { AppColor, ScreenNames, SpaceType, TransactionType } from '@shared/enums';
import { RATE_LIMITED_MESSAGE } from '@shared/utils/error';
import type { MainTabParamList } from '@shared/types';
import HomeScreen from './HomeScreen';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const { ScrollView, View } = jest.requireActual('react-native');

  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    { children }: { children: ReactNode },
    ref: Ref<unknown>,
  ) {
    const [isOpen, setOpen] = React.useState(false);
    React.useImperativeHandle(ref, () => ({ present: () => setOpen(true), dismiss: () => setOpen(false) }));
    return isOpen ? children : null;
  });

  return {
    BottomSheetModal,
    BottomSheetBackdrop: () => null,
    BottomSheetView: View,
    BottomSheetScrollView: ScrollView,
    useBottomSheet: () => ({ close: () => {} }),
  };
});

const mockedRequest = jest.fn();
jest.mock('@api/instance', () =>
  jest.requireActual('@api/testing').withTransport((request: unknown) => mockedRequest(request)),
);
jest.mock('expo-secure-store');

jest.useFakeTimers({ now: new Date(2026, 8, 28, 12) });

interface RequestConfig {
  url: string;
  params?: Record<string, string | undefined>;
}

const space = (type: SpaceType, memberCount = 3): Space => ({
  id: 1,
  name: 'Family budget',
  type,
  currency: { id: 1, code: 'USD', name: 'US Dollar' },
  role: 'owner',
  member_count: memberCount,
  created_at: '2026-01-01T00:00:00.000Z',
});

let fixture = STATS_FIXTURES.month;

const NO_LIMITS: GetLimitsResponse = { total: null, categories: [], over_allocation: null };
let limitsResponse: GetLimitsResponse = NO_LIMITS;

const limitView = (id: number, name: string, amount: string, spent: number): LimitView => ({
  id,
  name: null,
  amount,
  spent,
  in_percent: Math.round((spent / Number(amount)) * 100),
  categories: [{ id, name, icon: 'other', color: AppColor.SLATE }],
});

const respond = ({ url, params }: RequestConfig) => {
  if (url.endsWith('/statistics/summary')) return Promise.resolve({ data: fixture.summary });
  if (url.endsWith('/statistics/breakdown')) {
    return Promise.resolve({ data: fixture.breakdown[params?.transaction_type as TransactionType] });
  }
  if (url.endsWith('/transactions/feed')) {
    return Promise.resolve({ data: feedDto([transactionDto({ date: '2026-09-27' })]) });
  }
  if (url.endsWith('/limits')) return Promise.resolve({ data: limitsResponse });

  return Promise.resolve({ data: [] });
};

const Tab = createBottomTabNavigator<MainTabParamList>();
const navigationRef = createNavigationContainerRef<MainTabParamList>();
const Stub = () => <Text>Elsewhere</Text>;

const renderHome = (type = SpaceType.GROUP, memberCount = 3) => {
  const store = createAppStore();
  bindTestSession(store);
  withProfile(store);
  store.dispatch(
    spaceApi.util.upsertQueryEntries([
      { endpointName: 'getSpaces', arg: undefined, value: [space(type, memberCount)] },
    ]),
  );
  store.dispatch(activateSpace(1));

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer ref={navigationRef}>
            <Tab.Navigator screenOptions={{ headerShown: false }}>
              <Tab.Screen name={ScreenNames.HOME_TAB} component={HomeScreen} />
              <Tab.Screen name={ScreenNames.TRANSACTIONS_TAB} component={Stub} />
              <Tab.Screen name={ScreenNames.STATS_TAB} component={Stub} />
              <Tab.Screen name={ScreenNames.LIMITS_TAB} component={Stub} />
            </Tab.Navigator>
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );

  return store;
};

const settle = () => act(async () => jest.advanceTimersByTimeAsync(50));
const requests = (end: string) =>
  mockedRequest.mock.calls.map(([config]: [RequestConfig]) => config).filter(({ url }) => url.endsWith(end));

beforeEach(() => {
  jest.clearAllMocks();
  fixture = STATS_FIXTURES.month;
  limitsResponse = NO_LIMITS;
  mockedRequest.mockImplementation(respond);
});

describe('HomeScreen', () => {
  it("shows the month's net, top spending, spending by assignment and recent transactions, all of one month", async () => {
    renderHome();
    await settle();

    expect(screen.getByText('September 2026')).toBeTruthy();
    expect(screen.getByText('This month')).toBeTruthy();
    expect(screen.getByText('September net')).toBeTruthy();
    expect(screen.getByText('$1 185.60')).toBeTruthy();
    expect(screen.getByText(/^Saved \d+% of income$/)).toBeTruthy();
    expect(screen.getByText('Top spending')).toBeTruthy();
    expect(screen.getByText('Housing')).toBeTruthy();
    expect(screen.getByText('Spending by assignment')).toBeTruthy();
    expect(screen.getByText('Whole space')).toBeTruthy();
    expect(screen.getByText('No member assigned')).toBeTruthy();
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.queryByText(/^Latest transactions/)).toBeNull();
    expect(screen.queryByLabelText('Delete')).toBeNull();

    const [summary] = requests('/statistics/summary');
    const [breakdown] = requests('/statistics/breakdown');
    const [feed] = requests('/transactions/feed');
    expect(summary.params).toMatchObject({ period: 'month', anchor_date: '2026-09-01' });
    expect(breakdown.params).toMatchObject({ transaction_type: 'expense', as_of: summary.params?.as_of });
    expect(feed.params).toMatchObject({ from_date: '2026-09-01', limit: 5 });
    expect(requests('/statistics/trend')).toEqual([]);
  });

  describe('when the summary and the breakdown disagree', () => {
    const offTotal = { amount: '1.00', count: 1 };
    // The first `mismatched` breakdowns were read after a change the summary did not see.
    const answerMismatched = (mismatched: number) => {
      let breakdowns = 0;
      mockedRequest.mockImplementation((config: RequestConfig) => {
        if (config.url.endsWith('/statistics/breakdown') && breakdowns++ < mismatched) {
          return Promise.resolve({ data: { ...fixture.breakdown[TransactionType.EXPENSE], total: offTotal } });
        }
        return respond(config);
      });
    };
    const cycles = () =>
      requests('/statistics/summary').map((summary, index) => [
        summary.params?.as_of,
        requests('/statistics/breakdown')[index]?.params?.as_of,
      ]);

    it('reads both again once, on one as_of, and shows the pair that agrees', async () => {
      answerMismatched(1);
      renderHome();
      await settle();

      expect(cycles()).toHaveLength(2);
      cycles().forEach(([summaryAsOf, breakdownAsOf]) => expect(breakdownAsOf).toBe(summaryAsOf));
      expect(requests('/statistics/trend')).toEqual([]);
      expect(screen.getByText('Housing')).toBeTruthy();
      expect(screen.queryByText('The figures changed while they loaded and may not add up.')).toBeNull();
    });

    it('says so when they still disagree, and reads them again on Retry', async () => {
      answerMismatched(3);
      renderHome();
      await settle();

      expect(cycles()).toHaveLength(2);
      expect(screen.getByText('The figures changed while they loaded and may not add up.')).toBeTruthy();

      fireEvent.press(screen.getByText('Retry'));
      await settle();

      expect(cycles()).toHaveLength(4);
      cycles().forEach(([summaryAsOf, breakdownAsOf]) => expect(breakdownAsOf).toBe(summaryAsOf));
      expect(requests('/statistics/trend')).toEqual([]);
      expect(screen.queryByText('The figures changed while they loaded and may not add up.')).toBeNull();
    });
  });

  it('moves to an earlier month and back, never past the current one', async () => {
    renderHome();
    await settle();

    expect(screen.getByLabelText('Next month')).toBeDisabled();
    fireEvent.press(screen.getByLabelText('Previous month'));
    await settle();

    expect(screen.getByText('August 2026')).toBeTruthy();
    expect(requests('/statistics/summary').at(-1)?.params).toMatchObject({ anchor_date: '2026-08-01' });
    expect(requests('/transactions/feed').at(-1)?.params).toMatchObject({ from_date: '2026-08-01' });

    fireEvent.press(screen.getByText('Back to September'));
    await settle();
    expect(screen.getByText('This month')).toBeTruthy();
  });

  it('opens Stats and History on its month, type and assignment', async () => {
    renderHome();
    await settle();

    const byCategory = {
      screen: ScreenNames.STATS_OVERVIEW_SCREEN,
      params: {
        focus: { spaceId: 1, month: '2026-09-01', transactionType: 'expense', mode: 'category' },
      },
    };
    const statsParams = () =>
      navigationRef.getRootState()?.routes.find(({ name }) => name === ScreenNames.STATS_TAB)?.params;

    fireEvent.press(screen.getByLabelText('Top spending: see all'));
    expect(navigationRef.getCurrentRoute()?.name).toBe(ScreenNames.STATS_TAB);
    expect(statsParams()).toEqual(byCategory);

    act(() => navigationRef.navigate(ScreenNames.HOME_TAB));
    fireEvent.press(screen.getByLabelText(/^Top spending: .*Open the breakdown$/));
    expect(navigationRef.getCurrentRoute()?.name).toBe(ScreenNames.STATS_TAB);
    expect(statsParams()).toEqual(byCategory);

    act(() => navigationRef.navigate(ScreenNames.HOME_TAB));
    fireEvent.press(screen.getByLabelText(/^Whole space, .* Show its expenses$/));
    expect(navigationRef.getCurrentRoute()).toMatchObject({
      name: ScreenNames.TRANSACTIONS_TAB,
      params: {
        focus: {
          spaceId: 1,
          month: '2026-09-01',
          transactionType: 'expense',
          assignment: 'space',
          assignmentName: 'Whole space',
        },
      },
    });
  });

  it('keeps the space and the month above the scrolling dashboard', async () => {
    renderHome();
    await settle();
    const dashboard = within(screen.getByTestId('home-dashboard'));

    expect(screen.getByText('Family budget')).toBeTruthy();
    expect(dashboard.queryByText('Family budget')).toBeNull();
    expect(screen.getByText('September 2026')).toBeTruthy();
    expect(dashboard.queryByText('September 2026')).toBeNull();
    expect(dashboard.queryByLabelText('Previous month')).toBeNull();
    expect(dashboard.getByText('September net')).toBeTruthy();
    expect(dashboard.getByText('Recent')).toBeTruthy();
  });

  it('opens History on the whole month from the preview, with no type or assignment', async () => {
    renderHome();
    await settle();

    fireEvent.press(screen.getByRole('button', { name: 'All transactions for September' }));

    expect(navigationRef.getCurrentRoute()).toMatchObject({
      name: ScreenNames.TRANSACTIONS_TAB,
      params: { focus: { spaceId: 1, month: '2026-09-01' } },
    });
    const { focus } = navigationRef.getCurrentRoute()?.params as MainTabParamList[ScreenNames.TRANSACTIONS_TAB] & {
      focus: object;
    };
    expect(Object.keys(focus).sort()).toEqual(['month', 'spaceId']);
  });

  it("names an earlier year's month with its year, in the preview and its History button", async () => {
    renderHome();
    await settle();

    for (let month = 0; month < 9; month += 1) fireEvent.press(screen.getByLabelText('Previous month'));
    await settle();

    expect(screen.getByText('December 2025')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'All transactions for December 2025' }));
    expect(navigationRef.getCurrentRoute()?.params).toMatchObject({
      focus: { spaceId: 1, month: '2025-12-01' },
    });
  });

  it('opens the month a record was saved to, in its own space only, and takes the request off the route', async () => {
    renderHome();
    await settle();

    act(() =>
      navigationRef.navigate(ScreenNames.HOME_TAB, {
        showMonth: { spaceId: 2, month: '2026-07-04' },
      }),
    );
    await settle();
    expect(screen.getByText('September 2026')).toBeTruthy();

    act(() =>
      navigationRef.navigate(ScreenNames.HOME_TAB, {
        showMonth: { spaceId: 1, month: '2026-07-04' },
      }),
    );
    await settle();

    expect(screen.getByText('July 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All transactions for July' })).toBeTruthy();
    expect(requests('/transactions/feed').at(-1)?.params).toMatchObject({ from_date: '2026-07-01' });
    expect(navigationRef.getCurrentRoute()?.params).toEqual({ showMonth: undefined });
  });

  it('hides every amount on request, the recent transactions included', async () => {
    renderHome();
    await settle();

    fireEvent.press(screen.getByLabelText('Hide amounts'));

    expect(screen.queryByText('$1 185.60')).toBeNull();
    expect(screen.getAllByText('$••••').length).toBeGreaterThan(2);
    expect(screen.getAllByText('−$••••').length).toBeGreaterThan(0);
  });

  describe('the amounts toggle', () => {
    const fail = () =>
      Promise.reject({
        response: { status: 500, data: { statusCode: 500, message: 'boom', path: '', timestamp: '' } },
      });
    const header = () => within(screen.getByTestId('home-header'));
    const dashboard = () => within(screen.getByTestId('home-dashboard'));

    beforeEach(() => AsyncStorage.clear());

    it.each([
      ['with figures', () => respond],
      ['in a space with no transactions yet', () => ((fixture = STATS_FIXTURES.noHistory), respond)],
      ['while the month loads', () => () => new Promise(() => {})],
      ['when the month could not load', () => fail],
    ])('sits in the fixed header and works %s', async (_state, answer) => {
      mockedRequest.mockImplementation(answer());
      renderHome();
      await settle();

      expect(dashboard().queryByLabelText('Hide amounts')).toBeNull();
      fireEvent.press(header().getByLabelText('Hide amounts'));
      expect(header().getByLabelText('Show amounts')).toBeTruthy();

      fireEvent.press(header().getByLabelText('Show amounts'));
      expect(header().getByLabelText('Hide amounts')).toBeTruthy();
    });

    it('masks the amounts read out by a screen reader too', async () => {
      renderHome();
      await settle();
      const assignmentLabel = () =>
        dashboard().getByLabelText(/^Whole space, .* Show its expenses$/).props.accessibilityLabel;
      expect(assignmentLabel()).not.toContain('••••');

      fireEvent.press(header().getByLabelText('Hide amounts'));

      expect(assignmentLabel()).toContain('••••');
    });
  });

  describe('before its figures arrive', () => {
    const never = () => new Promise<never>(() => {});
    const fail = () =>
      Promise.reject({
        response: { status: 500, data: { statusCode: 500, message: 'boom', path: '', timestamp: '' } },
      });
    const verdicts = () => screen.queryAllByText(/^(Saved|Spent) /);

    it('holds each block’s place with no figures, and keeps the header usable', async () => {
      mockedRequest.mockImplementation((config: RequestConfig) =>
        config.url.includes('/statistics/') ? never() : respond(config),
      );
      renderHome();
      await settle();

      expect(screen.getByLabelText('Loading the month')).toBeTruthy();
      expect(screen.getByLabelText('Loading top spending')).toBeTruthy();
      expect(screen.getByLabelText('Loading spending by assignment')).toBeTruthy();
      expect(screen.queryByText('$0.00')).toBeNull();
      expect(verdicts()).toEqual([]);

      fireEvent.press(screen.getByLabelText('Previous month'));
      await settle();
      expect(screen.getByText('August 2026')).toBeTruthy();
    });

    it('loads the blocks apart, and retries the one that failed on its own', async () => {
      let breakdown: () => Promise<unknown> = fail;
      mockedRequest.mockImplementation((config: RequestConfig) =>
        config.url.endsWith('/statistics/breakdown') ? breakdown() : respond(config),
      );
      renderHome();
      await settle();

      expect(screen.getByText('September net')).toBeTruthy();
      expect(screen.queryByLabelText('Loading the month')).toBeNull();
      expect(screen.getAllByText('Couldn’t load the breakdown.').length).toBeGreaterThan(0);

      breakdown = () =>
        respond({ url: '/statistics/breakdown', params: { transaction_type: TransactionType.EXPENSE } });
      fireEvent.press(screen.getAllByText('Retry').at(-1)!);
      await settle();

      expect(screen.queryByText('Couldn’t load the breakdown.')).toBeNull();
      expect(screen.getByLabelText('Top spending: see all')).toBeTruthy();
    });

    it('never shows the month left behind while the next one loads', async () => {
      renderHome();
      await settle();
      expect(verdicts()).not.toEqual([]);

      mockedRequest.mockImplementation((config: RequestConfig) =>
        config.url.includes('/statistics/') ? never() : respond(config),
      );
      fireEvent.press(screen.getByLabelText('Previous month'));
      await settle();

      expect(screen.queryByText('September net')).toBeNull();
      expect(screen.getByText('August net')).toBeTruthy();
      expect(screen.getByLabelText('Loading the month')).toBeTruthy();
      expect(screen.getByLabelText('Loading top spending')).toBeTruthy();
      expect(verdicts()).toEqual([]);
    });
  });

  it('leaves the assignment breakdown out of a personal space', async () => {
    renderHome(SpaceType.PERSONAL, 1);
    await settle();

    expect(screen.getByText('Top spending')).toBeTruthy();
    expect(screen.queryByText('Spending by assignment')).toBeNull();
  });

  it('offers the first transaction in a space with none, with nothing to set up first', async () => {
    fixture = STATS_FIXTURES.noHistory;
    renderHome();
    await settle();

    expect(screen.getByText('Start your first month')).toBeTruthy();
    fireEvent.press(screen.getByText('Add transaction'));
    expect(screen.queryByText('September net')).toBeNull();
  });

  it('says an earlier month had nothing, with zero totals and the way back', async () => {
    renderHome();
    await settle();
    fixture = STATS_FIXTURES.emptyPeriod;
    fireEvent.press(screen.getByLabelText('Previous month'));
    await settle();

    expect(screen.getByText('Nothing in August')).toBeTruthy();
    expect(screen.getByText('August net')).toBeTruthy();
    expect(screen.queryByText(/^(Saved|Spent) /)).toBeNull();
    expect(screen.queryByText('Top spending')).toBeNull();
    expect(screen.getAllByText('Back to September').length).toBeGreaterThan(0);
  });

  describe('a refresh asked for by hand', () => {
    const EUR = { id: 2, code: 'EUR', name: 'Euro' };
    const pull = () => act(() => screen.getByTestId('home-dashboard').props.refreshControl.props.onRefresh());
    const spinner = () => screen.getByTestId('home-dashboard').props.refreshControl.props.refreshing;

    let answerSpaces: () => Promise<{ data: unknown }>;
    const failSpaces = () =>
      Promise.reject({
        response: { status: 500, data: { statusCode: 500, message: 'boom', path: '', timestamp: '' } },
      });
    const changedSpaces = async () => ({ data: [{ ...space(SpaceType.GROUP), currency: EUR }] });

    const openHome = async () => {
      const store = renderHome();
      await settle();
      mockedRequest.mockClear();
      return { currency: () => selectCurrentSpaceCurrencyCode(store.getState()), store };
    };

    beforeEach(async () => {
      // Amounts hidden in another test stay hidden.
      await AsyncStorage.clear();
      answerSpaces = changedSpaces;
      mockedRequest.mockImplementation((config: RequestConfig) =>
        config.url === '/spaces' ? answerSpaces() : respond(config),
      );
    });

    it.each([
      ['a pull', pull],
      ['a tap on the shown tab', () => fireEvent.press(screen.getByRole('button', { name: ScreenNames.HOME_TAB }))],
    ])('finds on %s a currency changed elsewhere, asking for each thing once', async (_name, ask) => {
      const { currency } = await openHome();
      expect(requests('/spaces')).toHaveLength(0);

      ask();
      await settle();

      expect(currency()).toBe('EUR');
      expect(screen.getByText('€1 185.60')).toBeTruthy();
      expect(requests('/spaces')).toHaveLength(1);
      expect(requests('/statistics/summary')).toHaveLength(1);
      expect(requests('/statistics/breakdown')).toHaveLength(1);
      expect(requests('/transactions/feed')).toHaveLength(1);
    });

    it('asks for the spaces neither on a return to its tab nor again during the cooldown', async () => {
      await openHome();

      act(() => navigationRef.navigate(ScreenNames.STATS_TAB));
      await act(async () => jest.advanceTimersByTimeAsync(60_000));
      act(() => navigationRef.navigate(ScreenNames.HOME_TAB));
      await settle();
      expect(requests('/transactions/feed').length).toBeGreaterThan(0);
      expect(requests('/spaces')).toHaveLength(0);

      pull();
      await settle();
      await act(async () => jest.advanceTimersByTimeAsync(1000));
      pull();
      await settle();
      expect(requests('/spaces')).toHaveLength(1);

      await act(async () => jest.advanceTimersByTimeAsync(REFRESH_COOLDOWN_MS));
      pull();
      await settle();
      expect(requests('/spaces')).toHaveLength(2);
    });

    it('keeps its spinner, and takes no other pull, until a late answer about the spaces', async () => {
      const { currency } = await openHome();
      let release: () => void = () => {};
      answerSpaces = () => new Promise((resolve) => (release = () => void changedSpaces().then(resolve)));

      pull();
      await act(async () => jest.advanceTimersByTimeAsync(2 * REFRESH_COOLDOWN_MS));
      expect(spinner()).toBe(true);
      expect(currency()).toBe('USD');

      pull();
      await settle();
      expect(requests('/spaces')).toHaveLength(1);
      expect(requests('/statistics/summary')).toHaveLength(1);

      await act(async () => release());
      await settle();
      expect(spinner()).toBe(false);
      expect(currency()).toBe('EUR');
    });

    it('keeps the currency through a failure, says so, and recovers on Retry', async () => {
      const { currency } = await openHome();
      answerSpaces = failSpaces;

      pull();
      await settle();
      expect(currency()).toBe('USD');
      expect(screen.getByText('$1 185.60')).toBeTruthy();
      expect(screen.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
      expect(screen.UNSAFE_getByType(RefreshBanner)).toBeTruthy();
      expect(spinner()).toBe(false);
      expect(toastCount()).toBe(0);

      answerSpaces = changedSpaces;
      mockedRequest.mockClear();
      fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
      expect(screen.getByRole('button', { name: 'Retry' }).props.accessibilityState).toMatchObject({ busy: true });
      await settle();

      expect(currency()).toBe('EUR');
      expect(screen.queryByText(REFRESH_FAILED_TEXT)).toBeNull();
      expect(requests('/spaces')).toHaveLength(1);
      expect(requests('/statistics/summary')).toHaveLength(0);
    });

    it('asks for no spaces as a sign-out empties the cache', async () => {
      const { store } = await openHome();

      await act(async () => void (await store.dispatch(logoutMe())));
      await settle();

      expect(requests('/spaces')).toHaveLength(0);
    });
  });
});

describe('HomeScreen limits', () => {
  const period = { time_zone: 'Europe/Berlin', start_date: '2026-09-01', end_date: '2026-09-30' };
  const dashboard = () => within(screen.getByTestId('home-dashboard'));

  it('shows no limits card when the space has no limits', async () => {
    renderHome();
    await settle();

    expect(screen.getByText('September net')).toBeTruthy();
    expect(dashboard().queryByText('Limits')).toBeNull();
    expect(screen.queryByText('Monthly limit')).toBeNull();
  });

  it('shows how much of the monthly limit is left, between the month and top spending, and opens Limits', async () => {
    limitsResponse = { ...NO_LIMITS, period, total: { ...limitView(9, 'Total', '4500.00', 3150), name: 'Total' } };
    renderHome();
    await settle();

    expect(screen.getByText('Monthly limit')).toBeTruthy();
    expect(screen.getByText('$1\u00a0350.00 left')).toBeTruthy();
    expect(screen.getByText('of $4\u00a0500.00')).toBeTruthy();
    expect(screen.getByText('70% used')).toBeTruthy();
    expect(screen.getByText('3 days left')).toBeTruthy();
    const titles = dashboard()
      .queryAllByText(/^(September net|Limits|Top spending|Recent)$/)
      .map(({ props }) => props.children);
    expect(titles).toEqual(['September net', 'Limits', 'Top spending', 'Recent']);

    fireEvent.press(screen.getByLabelText('Limits: see all'));
    expect(navigationRef.getCurrentRoute()?.name).toBe(ScreenNames.LIMITS_TAB);

    act(() => navigationRef.navigate(ScreenNames.HOME_TAB));
    fireEvent.press(screen.getByLabelText(/^Monthly limit: .*Open Limits$/));
    expect(navigationRef.getCurrentRoute()?.name).toBe(ScreenNames.LIMITS_TAB);
  });

  it('says how far over the limit the month is, and masks the amounts with the eye', async () => {
    limitsResponse = { ...NO_LIMITS, period, total: limitView(9, 'Total', '4500.00', 4620) };
    renderHome();
    await settle();

    expect(screen.getByText('$120.00 over')).toBeTruthy();
    expect(screen.getByText('$4\u00a0500.00')).toBeTruthy();
    expect(screen.getByText('102% used')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Hide amounts'));
    expect(screen.getByText('$•••• over')).toBeTruthy();
    expect(screen.getByText('102% used')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Show amounts'));
  });

  it('shows the three category limits with the highest share used when there is no total', async () => {
    limitsResponse = {
      ...NO_LIMITS,
      period,
      categories: [
        limitView(1, 'Transport', '200.00', 90),
        limitView(2, 'Grocery', '600.00', 610),
        limitView(3, 'Fun', '150.00', 20),
        limitView(4, 'Restaurant', '350.00', 280),
      ],
    };
    renderHome();
    await settle();

    expect(screen.queryByText('Monthly limit')).toBeNull();
    expect(dashboard().getByText('Limits')).toBeTruthy();
    const names = screen.queryAllByText(/^(Transport|Grocery|Fun|Restaurant)$/).map(({ props }) => props.children);
    expect(names).toEqual(['Grocery', 'Restaurant', 'Transport']);
    expect(screen.getByText('$610.00 of $600.00')).toBeTruthy();
  });

  it('shows no limits card for a past month', async () => {
    limitsResponse = { ...NO_LIMITS, period, total: limitView(9, 'Total', '4500.00', 3150) };
    renderHome();
    await settle();
    expect(screen.getByText('Monthly limit')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Previous month'));
    await settle();
    expect(screen.getByText('August net')).toBeTruthy();
    expect(screen.queryByText('Monthly limit')).toBeNull();
  });

  it('shows no limits card while the limits load', async () => {
    const never = () => new Promise<never>(() => {});
    mockedRequest.mockImplementation((config: RequestConfig) =>
      config.url.endsWith('/limits') ? never() : respond(config),
    );
    renderHome();
    await settle();
    expect(screen.getByText('September net')).toBeTruthy();
    expect(dashboard().queryByText('Limits')).toBeNull();
  });

  it('shows no limits card after the limits failed to load', async () => {
    mockedRequest.mockImplementation((config: RequestConfig) =>
      config.url.endsWith('/limits')
        ? Promise.reject({
            response: { status: 500, data: { statusCode: 500, message: 'boom', path: '', timestamp: '' } },
          })
        : respond(config),
    );
    renderHome();
    await settle();
    expect(screen.getByText('September net')).toBeTruthy();
    expect(dashboard().queryByText('Limits')).toBeNull();
  });
});

// Through the app's own HTTP client: only the transport answers 429.
describe('HomeScreen refresh the server rate-limits', () => {
  const period = { time_zone: 'Europe/Berlin', start_date: '2026-09-01', end_date: '2026-09-30' };
  const pull = () => act(() => screen.getByTestId('home-dashboard').props.refreshControl.props.onRefresh());
  const tooManyRequests = () =>
    Promise.reject({
      response: { status: 429, data: { statusCode: 429, message: 'Slow down', path: '', timestamp: '' } },
    });
  const banners = () => screen.UNSAFE_queryAllByType(RefreshBanner);
  const retryButton = () => screen.getByRole('button', { name: 'Retry' });

  let limited: string | null;
  let answerLimited: () => Promise<unknown>;

  const openHome = async () => {
    const store = renderHome();
    await settle();
    expect(screen.getByText('$1 185.60')).toBeTruthy();
    expect(screen.getByText('Monthly limit')).toBeTruthy();
    expect(screen.getByText('Food')).toBeTruthy();
    return store;
  };

  beforeEach(async () => {
    await AsyncStorage.clear();
    limitsResponse = { ...NO_LIMITS, period, total: { ...limitView(9, 'Total', '4500.00', 3150), name: 'Total' } };
    limited = null;
    answerLimited = tooManyRequests;
    mockedRequest.mockImplementation((config: RequestConfig) => {
      if (limited !== null && config.url.endsWith(limited)) return answerLimited();
      if (config.url === '/spaces') return Promise.resolve({ data: [space(SpaceType.GROUP)] });
      return respond(config);
    });
  });

  it.each(['/spaces', '/limits', '/transactions/feed', '/statistics/summary', '/statistics/breakdown'])(
    'keeps what %s showed under the one refresh banner, with no rate-limit toast, until a Retry succeeds',
    async (end) => {
      await openHome();
      limited = end;
      const sent = requests(end).length;

      pull();
      await settle();
      expect(requests(end)).toHaveLength(sent + 1);
      expect(screen.getByText('$1 185.60')).toBeTruthy();
      expect(screen.getByText('Monthly limit')).toBeTruthy();
      expect(screen.getByText('Food')).toBeTruthy();
      expect(banners()).toHaveLength(1);
      expect(screen.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
      expect(toastCount()).toBe(0);

      // A Retry the server rate-limits again stays busy while it waits, then keeps the banner, still without a toast.
      let release: () => void = () => {};
      answerLimited = () => new Promise((_resolve, reject) => (release = () => void tooManyRequests().catch(reject)));
      fireEvent.press(retryButton());
      await settle();
      expect(retryButton().props.accessibilityState).toMatchObject({ busy: true });
      await act(async () => release());
      await settle();
      expect(banners()).toHaveLength(1);
      expect(retryButton().props.accessibilityState).toMatchObject({ busy: false });
      expect(toastCount()).toBe(0);

      limited = null;
      fireEvent.press(retryButton());
      await settle();
      expect(banners()).toHaveLength(0);
      expect(toastCount()).toBe(0);
    },
  );

  // Limits explains no refresh failure of its own, so a limits read Home does not show in view keeps its toast.
  describe('leaves the rate-limit toast to a limits refresh', () => {
    const refreshLimits = (store: ReturnType<typeof renderHome>) =>
      act(() => void store.dispatch(baseApi.util.invalidateTags(spaceTags(1, 'Limits'))));

    it('while another tab is shown', async () => {
      const store = await openHome();
      limited = '/limits';

      act(() => navigationRef.navigate(ScreenNames.LIMITS_TAB));
      refreshLimits(store);
      await settle();

      expect(requests('/limits')).toHaveLength(2);
      expect(toastCount()).toBe(1);
      expect(screen.getByText(RATE_LIMITED_MESSAGE)).toBeTruthy();
    });

    it('for a month whose limits Home does not show', async () => {
      const store = await openHome();
      fireEvent.press(screen.getByLabelText('Previous month'));
      await settle();
      expect(screen.getByText('August net')).toBeTruthy();
      limited = '/limits';

      refreshLimits(store);
      await settle();

      expect(requests('/limits')).toHaveLength(2);
      expect(toastCount()).toBe(1);
      expect(banners()).toHaveLength(0);
    });
  });
});
