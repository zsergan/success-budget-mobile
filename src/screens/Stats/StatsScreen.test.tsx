import type { ReactNode, Ref } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import { bindTestSession } from '@api/testing';
import { withSheetHost } from '@components/ConfirmationSheet/testing';
import { useToastControl } from '@components/Toast/ToastProvider';
import { RefreshBanner } from '@components';
import { REFRESH_FAILED_TEXT } from '@components/RefreshBanner/RefreshBanner';
import { toastCount, withToasts } from '@components/Toast/testing';
import focusedRoutePath from '@navigation/focusedRoutePath';
import StatsNavigator from '@navigation/StatsNavigator';
import { TransactionsScreen } from '@screens';
import { withProfile } from '@redux/state/profile/fixtures';
import { createAppStore } from '@redux/Store';
import launchInitialState from '@redux/state/launch/initialState';
import { spaceApi } from '@redux/state/space/api';
import { activateSpace } from '@redux/state/space/thunks';
import { transactionApi } from '@redux/state/transaction/api';
import type { Space } from '@api/dto';
import { ScreenNames, SpaceType, TransactionType } from '@shared/enums';
import type { HistoryFilter, MainTabParamList } from '@shared/types';
import type { StatsFixture } from './fixtures/statsFixtures';
import { STATS_FIXTURES } from './fixtures/statsFixtures';
import { createTransactionResponseDto, feedDto } from '@redux/state/transaction/fixtures';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const { ScrollView, TextInput, View } = jest.requireActual('react-native');
  const SheetContext = React.createContext({ close: () => {} });

  // Shows a sheet's content only between present() and close(), as the real modal does.
  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    { children }: { children: ReactNode },
    ref: Ref<unknown>,
  ) {
    const [isOpen, setOpen] = React.useState(false);
    const close = () => setOpen(false);
    React.useImperativeHandle(ref, () => ({ present: () => setOpen(true), dismiss: close, close }));

    return isOpen ? <SheetContext.Provider value={{ close }}>{children}</SheetContext.Provider> : null;
  });

  return {
    BottomSheetModal,
    BottomSheetBackdrop: () => null,
    BottomSheetView: View,
    BottomSheetScrollView: ScrollView,
    BottomSheetTextInput: TextInput,
    useBottomSheet: () => React.useContext(SheetContext),
  };
});

const mockedRequest = jest.fn();

jest.mock('@api/instance', () =>
  jest.requireActual('@api/testing').withTransport((request: unknown) => mockedRequest(request)),
);
jest.mock('expo-secure-store');

// RTK Query schedules cache removal and batched notifications on timers that would otherwise outlive the test.
jest.useFakeTimers({ now: new Date(2026, 8, 28, 12) });

type Block = 'summary' | 'trend' | 'breakdown';

interface RequestConfig {
  url: string;
  method?: string;
  params?: Record<string, string | undefined>;
}

const failure = (statusCode: number) => () =>
  Promise.reject({
    response: { status: statusCode, data: { statusCode, message: 'boom', timestamp: '2026-09-28T09:41:22.000Z' } },
  });

let fixture: StatsFixture;
let fixtureFor: (config: RequestConfig) => StatsFixture;
// Set to play a server whose clock is behind the device's: a later as_of is refused, and none means its own now.
let serverNow: string | null;
let fail: Partial<Record<Block, () => Promise<never>>>;
let respondSpaces: () => Promise<unknown>;

const personal: Space = {
  id: 1,
  name: 'Personal',
  type: SpaceType.PERSONAL,
  currency: { id: 1, code: 'USD', name: 'US Dollar' },
  role: 'owner',
  member_count: 1,
  created_at: '2026-01-01T00:00:00.000Z',
};

const blockOf = (url: string) => url.split('/').pop() as Block;
const statsCalls = (block?: Block) =>
  mockedRequest.mock.calls
    .map(([config]: [RequestConfig]) => config)
    .filter(({ url }) => url.includes('/statistics/') && (!block || blockOf(url) === block));
const statsRequests = (block?: Block) => statsCalls(block).map(({ url }) => url);
const lastParams = (block: Block) => statsCalls(block).at(-1)?.params;

const answer = (config: RequestConfig) => {
  const block = blockOf(config.url);
  const stats = fixtureFor(config);
  const data =
    block === 'breakdown' ? stats.breakdown[config.params?.transaction_type as TransactionType] : stats[block];
  if (serverNow === null) return Promise.resolve({ data });

  const asOf = config.params?.as_of;
  if (asOf && asOf > serverNow) {
    return Promise.reject({
      response: {
        status: 400,
        data: { statusCode: 400, message: [{ field: 'as_of', error: 'future' }], timestamp: serverNow },
      },
    });
  }

  return Promise.resolve({ data: { ...data, period: { ...data.period, as_of: asOf ?? serverNow } } });
};

const Tab = createBottomTabNavigator<MainTabParamList>();
const navigationRef = createNavigationContainerRef<MainTabParamList>();

const currentRouteName = () => navigationRef.getCurrentRoute()?.name;
const focusedTab = () => {
  const state = navigationRef.getRootState();

  return state?.routes[state.index].name;
};
// The Stats tab's own stack, whichever tab is in focus.
const statsStack = () =>
  (navigationRef.getRootState()?.routes.find(({ name }) => name === ScreenNames.STATS_TAB)?.state?.routes ?? []).map(
    ({ name }) => name,
  );
const shownFilter = () => (navigationRef.getCurrentRoute()?.params as { filter?: HistoryFilter } | undefined)?.filter;
const feedParams = () =>
  mockedRequest.mock.calls
    .map(([config]: [RequestConfig]) => config)
    .filter(({ url }) => url.endsWith('/transactions/feed'))
    .map(({ params }) => params);
const backToStats = async () => {
  fireEvent.press(screen.getByRole('button', { name: 'Back to Stats' }));
  await settle();
};

// Tells the toast which screen is focused, as RootNavigator does.
const RoutedContainer = ({ children }: { children: ReactNode }) => {
  const { reportRoute } = useToastControl();
  const report = () => reportRoute(focusedRoutePath(navigationRef.getRootState()), true);

  return (
    <NavigationContainer ref={navigationRef} onReady={report} onStateChange={report}>
      {children}
    </NavigationContainer>
  );
};

const renderStats = ({ spaceId = 1 }: { spaceId?: number | null } = {}) => {
  // An open app: while it launches, the launch makes the first selection.
  const store = createAppStore({ launch: { ...launchInitialState, phase: 'ready' } });
  bindTestSession(store);
  withProfile(store);
  if (spaceId !== null) store.dispatch(activateSpace(spaceId));
  // The app keeps the spaces list subscribed from sign-in on.
  store.dispatch(spaceApi.endpoints.getSpaces.initiate());

  const view = render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <RoutedContainer>
            <Tab.Navigator initialRouteName={ScreenNames.STATS_TAB} screenOptions={{ headerShown: false }}>
              <Tab.Screen name={ScreenNames.HOME_TAB} component={() => null} />
              <Tab.Screen name={ScreenNames.TRANSACTIONS_TAB} component={TransactionsScreen} />
              <Tab.Screen name={ScreenNames.STATS_TAB} component={StatsNavigator} />
            </Tab.Navigator>
          </RoutedContainer>,
        ),
      )}
    </Provider>,
  );

  return { store, ...view };
};

// The rows past the first screenful would wait for real layout and scroll events that a test can't produce.
const renderAllRows = () => {
  const list = FlatList as unknown as { defaultProps?: object };
  list.defaultProps = { ...list.defaultProps, initialNumToRender: 100 };
};

const spacesRequests = () => mockedRequest.mock.calls.filter(([config]: [RequestConfig]) => config.url === '/spaces');

const settle = () => act(async () => jest.advanceTimersByTimeAsync(10));

const STALE_BANNER = REFRESH_FAILED_TEXT;
const bannerRetry = () => screen.getByRole('button', { name: 'Retry' });
// Lets an exit animation finish.
const afterExit = () => act(async () => jest.advanceTimersByTimeAsync(300));

// A return after the stale time refreshes every block.
const refreshOnReturn = async () => {
  act(() => navigationRef.navigate(ScreenNames.HOME_TAB));
  await act(async () => jest.advanceTimersByTimeAsync(31_000));
  act(() => navigationRef.navigate(ScreenNames.STATS_TAB));
  await settle();
};

beforeAll(renderAllRows);

beforeEach(() => {
  jest.clearAllMocks();
  fixture = STATS_FIXTURES.month;
  fixtureFor = () => fixture;
  serverNow = null;
  fail = {};
  respondSpaces = () => Promise.resolve({ data: [] });
  mockedRequest.mockImplementation((config: RequestConfig) => {
    if (config.url.includes('/statistics/')) {
      const block = blockOf(config.url);

      return fail[block]?.() ?? answer(config);
    }

    if (config.method === 'POST') return Promise.resolve({ data: createTransactionResponseDto() });
    if (config.url.endsWith('/transactions/feed')) return Promise.resolve({ data: feedDto([]) });

    return config.url === '/spaces' ? respondSpaces() : Promise.resolve({ data: null });
  });
});

describe('StatsScreen', () => {
  it('keeps its title, space and period above the report it scrolls under', async () => {
    respondSpaces = () => Promise.resolve({ data: [personal] });
    renderStats();
    await settle();
    const report = within(screen.getByTestId('stats-report'));

    expect(report.getByText('Housing')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Stats' })).toBeTruthy();
    expect(screen.getByText('Personal · USD')).toBeTruthy();
    expect(screen.getByText('Week')).toBeTruthy();
    expect(report.queryByRole('header', { name: 'Stats' })).toBeNull();
    expect(report.queryByText('Week')).toBeNull();
    expect(report.queryByLabelText(/^Period /)).toBeNull();
  });

  it("leads with the period's net in the shared summary card, each total with one arrow and the compared dates", async () => {
    renderStats();
    await settle();
    const report = within(screen.getByTestId('stats-report'));

    expect(report.getByText('September net')).toBeTruthy();
    expect(report.getByLabelText('September net, $1,185.60, income minus expenses')).toBeTruthy();
    expect(report.getByText('Income − expenses')).toBeTruthy();
    expect(report.getByText('$434.00 (12%)')).toBeTruthy();
    expect(report.getByLabelText('Expenses increased by $110.40, 4 percent, compared with 1–28 Aug')).toBeTruthy();
    expect(report.getByText('Compared with 1–28 Aug')).toBeTruthy();
    expect(report.queryByText(/Surplus|Deficit|Balanced|Saved|^\+/)).toBeNull();
  });

  it('orders the report as summary, ranked breakdown, then income and expenses over time', async () => {
    renderStats();
    await settle();

    expect(screen.UNSAFE_getByType(FlatList).props.data.map(({ kind }: { kind: string }) => kind)).toEqual([
      'summary',
      'breakdownHeader',
      'donut',
      'row',
      'row',
      'row',
      'row',
      'more',
      'trend',
    ]);
    expect(screen.getByRole('header', { name: 'Spending by category' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Income and expenses over time' })).toBeTruthy();
  });

  it('previews four category groups, shows the rest in place and folds them back with Other, asking nothing', async () => {
    renderStats();
    await settle();
    mockedRequest.mockClear();

    expect(screen.getByText('3 more, including Other')).toBeTruthy();
    expect(screen.queryByText('Other')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Show all categories, 3 more, including Other' }).props.accessibilityState,
    ).toMatchObject({ expanded: false });

    fireEvent.press(screen.getByText('Show all categories'));
    fireEvent.press(screen.getByText('Other'));
    expect(screen.getByText('Gifts')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show fewer categories' }).props.accessibilityState).toMatchObject({
      expanded: true,
    });

    fireEvent.press(screen.getByText('Show fewer'));
    expect(screen.queryByText('Other')).toBeNull();
    fireEvent.press(screen.getByText('Show all categories'));
    expect(screen.getByText('Other')).toBeTruthy();
    expect(screen.queryByText('Gifts')).toBeNull();
    await settle();

    expect(statsRequests()).toHaveLength(0);
  });

  it('lists every assignment with no preview, the whole space and nobody among them', async () => {
    renderStats();
    await settle();

    fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));

    expect(screen.getByText('Whole space')).toBeTruthy();
    expect(screen.getByText('No member assigned')).toBeTruthy();
    expect(screen.queryByText(/^Show all/)).toBeNull();
  });

  it('opens the full list for a donut pick the preview hides, and keeps the list open when the pick is cleared', async () => {
    renderStats();
    await settle();
    const donut = () => screen.getByRole('adjustable');
    const step = () => fireEvent(donut(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });

    step();
    expect(donut().props.accessibilityValue.text).toMatch(/^Other, /);
    // The donut's own label and the row it highlights.
    expect(screen.getAllByText('Other')).toHaveLength(2);
    expect(screen.getByText('Show fewer')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Clear selection' }));
    expect(donut().props.accessibilityValue.text).toMatch(/^Spent · September, /);
    expect(screen.getByText('Show fewer')).toBeTruthy();

    step();
    fireEvent.press(screen.getByText('Show fewer'));
    expect(donut().props.accessibilityValue.text).toMatch(/^Spent · September, /);
    expect(screen.queryByText('Other')).toBeNull();
  });

  it('keeps each view’s full list across type switches and starts a new period on the preview', async () => {
    renderStats();
    await settle();

    fireEvent.press(screen.getByText('Show all categories'));
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();
    fireEvent.press(screen.getByRole('tab', { name: 'Expense' }));
    await settle();
    expect(screen.getByText('Show fewer')).toBeTruthy();

    fireEvent.press(screen.getByText('Week'));
    await settle();
    fireEvent.press(screen.getByText('Month'));
    await settle();
    expect(screen.queryByText('Show fewer')).toBeNull();
  });

  it('switches the breakdown and opens Other without asking the server again', async () => {
    renderStats();
    await settle();
    expect(screen.getByText('Housing')).toBeTruthy();
    mockedRequest.mockClear();

    fireEvent.press(screen.getByText('By assignment'));
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('Whole space')).toBeTruthy();
    fireEvent.press(screen.getByText('By category'));
    fireEvent.press(screen.getByText('Show all categories'));
    fireEvent.press(screen.getByText('Other'));
    expect(screen.getByText('Gifts')).toBeTruthy();
    await settle();

    expect(statsRequests()).toHaveLength(0);
  });

  it('switches the breakdown to income asking only for the breakdown, and not again for the active type', async () => {
    renderStats();
    await settle();
    mockedRequest.mockClear();

    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();

    expect(statsRequests()).toEqual(['/spaces/1/statistics/breakdown']);
    expect(lastParams('breakdown')?.transaction_type).toBe('income');
    expect(screen.getByText('Salary')).toBeTruthy();
    expect(screen.queryByText('Housing')).toBeNull();

    mockedRequest.mockClear();
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    fireEvent.press(screen.getByRole('radio', { name: 'By category' }));
    await settle();

    expect(statsRequests()).toHaveLength(0);
  });

  it('keeps both switches over an empty or failed breakdown', async () => {
    fixture = STATS_FIXTURES.incomeOnly;
    renderStats();
    await settle();

    expect(screen.getByText('No expenses in this period')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Income' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'By assignment' })).toBeTruthy();

    fail.breakdown = failure(500);
    fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();

    expect(screen.getByText('Couldn’t load the breakdown')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Expense' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'By category' })).toBeTruthy();

    delete fail.breakdown;
    mockedRequest.mockClear();
    fireEvent.press(screen.getByText('Retry'));
    await settle();

    expect(statsRequests()).toEqual(['/spaces/1/statistics/breakdown']);
    expect(lastParams('breakdown')?.transaction_type).toBe('income');
    expect(screen.getByRole('adjustable').props.accessibilityLabel).toBe('Income by assignment');
  });

  it('charts income by category and by assignment under its own label', async () => {
    renderStats();
    await settle();
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();

    const donut = screen.getByRole('adjustable');
    expect(donut.props.accessibilityLabel).toBe('Income by category');
    expect(donut.props.accessibilityValue.text).toBe('Income · September, $4,050.00, 2 categories');
    expect(screen.getByText('Freelance')).toBeTruthy();

    fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));
    expect(screen.getByRole('adjustable').props.accessibilityValue.text).toBe(
      'Income · September, $4,050.00, 2 assignments',
    );
    expect(screen.getByText('No member assigned')).toBeTruthy();
  });

  it('keeps the grouping across a change of type', async () => {
    renderStats();
    await settle();
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();
    fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));
    fireEvent.press(screen.getByRole('tab', { name: 'Expense' }));
    await settle();

    expect(screen.getByRole('radio', { name: 'By assignment' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByRole('adjustable').props.accessibilityLabel).toBe('Expenses by assignment');
    expect(screen.getByText('You')).toBeTruthy();
  });

  it('draws a single group as the whole share', async () => {
    fixture = STATS_FIXTURES.incomeOnly;
    renderStats();
    await settle();
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();

    let shareRow = screen.getByText('100.0%').parent;
    while (shareRow && shareRow.type !== View) shareRow = shareRow.parent;
    const fill = shareRow?.findAll(
      (node) => node.type === View && !!StyleSheet.flatten(node.props.style)?.backgroundColor,
    );

    expect(screen.getByText('Freelance')).toBeTruthy();
    expect(fill?.map((node) => StyleSheet.flatten(node.props.style).width)).toContain('100%');
  });

  it('opens the transactions of deleted members and of an archived category', async () => {
    fixture = STATS_FIXTURES.deletedMembers;
    renderStats();
    await settle();
    fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));

    fireEvent.press(screen.getByText('Deleted member'));
    await settle();
    expect(currentRouteName()).toBe(ScreenNames.STATS_TRANSACTIONS_SCREEN);
    expect(shownFilter()).toMatchObject({ name: 'Deleted member', assignment: 'deleted_member' });
    await backToStats();

    fixture = STATS_FIXTURES.archived;
    fireEvent.press(screen.getByText('Week'));
    await settle();
    fireEvent.press(screen.getByRole('radio', { name: 'By category' }));
    fireEvent.press(screen.getByText('Show all categories'));
    expect(screen.getByText('Archived')).toBeTruthy();

    fireEvent.press(screen.getByText('Subscriptions'));
    expect(currentRouteName()).toBe(ScreenNames.STATS_TRANSACTIONS_SCREEN);
    expect(shownFilter()).toMatchObject({
      name: 'Subscriptions',
      transactionType: 'expense',
      kind: 'regular',
    });
  });

  it('points to the other type when the selected one is empty', async () => {
    fixture = STATS_FIXTURES.incomeOnly;
    renderStats();
    await settle();

    expect(screen.getByText('No expenses in this period')).toBeTruthy();
    expect(screen.getByText('Switch to Income to see what came in.')).toBeTruthy();
    expect(screen.queryByRole('adjustable')).toBeNull();
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Show income' }).props.style)).toMatchObject({
      alignSelf: 'stretch',
      borderWidth: 1,
      backgroundColor: 'transparent',
    });

    fireEvent.press(screen.getByRole('button', { name: 'Show income' }));
    await settle();
    expect(screen.getByRole('tab', { name: 'Income' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('adjustable').props.accessibilityValue.text).toBe(
      'Income · September, $1,700.00, 1 category',
    );

    fixture = STATS_FIXTURES.expenseOnly;
    fireEvent.press(screen.getByText('Week'));
    await settle();
    expect(screen.getByText('No income in this period')).toBeTruthy();
    expect(screen.getByText('Switch to Expense to see where the money went.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show expenses' })).toBeTruthy();
    expect(screen.queryByRole('adjustable')).toBeNull();
  });

  it('does not point to the other type from a summary left by an earlier cycle', async () => {
    fixture = STATS_FIXTURES.expenseOnly;
    const { store } = renderStats();
    await settle();
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();
    expect(screen.getByText('Switch to Expense to see where the money went.')).toBeTruthy();

    fixture = STATS_FIXTURES.noHistory;
    fail.summary = failure(500);
    await act(async () => {
      await store.dispatch(
        transactionApi.endpoints.deleteTransaction.initiate({
          spaceId: 1,
          transactionId: 'tx-1',
          idempotencyKey: 'key-delete',
          version: 1,
        }),
      );
    });
    await settle();

    expect(screen.getByText(STALE_BANNER)).toBeTruthy();
    expect(screen.getByText('No income in this period')).toBeTruthy();
    expect(screen.queryByText('Switch to Expense to see where the money went.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show expenses' })).toBeNull();
    expect(screen.getByText('It appears once income is recorded in this period.')).toBeTruthy();
  });

  it('calls a total of zero-amount transactions zero rather than empty', async () => {
    fixture = STATS_FIXTURES.zero;
    renderStats();
    await settle();

    expect(screen.getByText('Expense total is zero')).toBeTruthy();
    expect(screen.getByText('Expenses in this period add up to zero.')).toBeTruthy();
    expect(screen.queryByRole('adjustable')).toBeNull();

    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();
    expect(screen.getByText('Income total is zero')).toBeTruthy();
  });

  it('drops a picked segment whose group a refresh took away, and does not bring it back', async () => {
    const { store } = renderStats();
    await settle();
    const donutText = () => screen.getByRole('adjustable').props.accessibilityValue.text as string;
    const changeData = (stats: StatsFixture) =>
      act(async () => {
        fixture = stats;
        await store.dispatch(
          transactionApi.endpoints.createTransaction.initiate({
            spaceId: 1,
            idempotencyKey: `key-${stats.breakdown.expense.total.amount}`,
            data: {
              assignment: { kind: 'space' },
              category_id: 1,
              transaction_type: TransactionType.EXPENSE,
              amount: '1.00',
              date: '2026-09-28',
              time_zone: 'UTC',
            },
          }),
        );
      });

    for (let step = 0; step < 6; step += 1) {
      fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    }
    expect(donutText()).toMatch(/^Kids & School Supply/);

    await changeData(STATS_FIXTURES.week);
    await settle();
    expect(donutText()).toMatch(/^Spent/);

    await changeData(STATS_FIXTURES.month);
    await settle();
    expect(screen.getByText('Kids & School Supply')).toBeTruthy();
    expect(donutText()).toMatch(/^Spent/);
  });

  it('retries only the block that failed, in its own place', async () => {
    fail.trend = failure(500);
    renderStats();
    await settle();

    expect(screen.getByText('Couldn’t load the trend')).toBeTruthy();
    expect(screen.getByText('Housing')).toBeTruthy();
    expect(screen.queryByText(STALE_BANNER)).toBeNull();
    expect(toastCount()).toBe(0);

    mockedRequest.mockClear();
    delete fail.trend;
    fireEvent.press(screen.getByLabelText('Retry: Couldn’t load the trend'));
    await settle();

    expect(statsRequests('trend')).toHaveLength(1);
    expect(statsRequests()).toHaveLength(1);
    expect(screen.queryByText('Couldn’t load the trend')).toBeNull();
  });

  it('gives local errors to the totals and the breakdown too', async () => {
    fail.summary = failure(500);
    fail.breakdown = failure(500);
    renderStats();
    await settle();

    expect(screen.getByText('Couldn’t load the totals')).toBeTruthy();
    expect(screen.getByText('Couldn’t load the breakdown')).toBeTruthy();
    expect(screen.queryByText('Couldn’t load your stats')).toBeNull();
  });

  it('shows one load failure when every block failed, and retries them all', async () => {
    fail = { summary: failure(503), trend: failure(503), breakdown: failure(503) };
    renderStats();
    await settle();

    expect(screen.getByText('Couldn’t load your stats')).toBeTruthy();
    expect(screen.getByText(/^Error 503 · /)).toBeTruthy();
    expect(screen.queryByText('Couldn’t load the trend')).toBeNull();
    expect(toastCount()).toBe(0);

    fail = {};
    fireEvent.press(screen.getByText('Retry'));
    await settle();

    expect(screen.getByText('Housing')).toBeTruthy();
  });

  it('treats a refused space as lost access: no Retry, the spaces list is checked again', async () => {
    fail = { summary: failure(403), trend: failure(403), breakdown: failure(403) };
    renderStats();
    await settle();

    expect(screen.getByText('No access to this space')).toBeTruthy();
    expect(screen.queryByText('Retry')).toBeNull();
    expect(spacesRequests()).toHaveLength(2);
    expect(statsRequests()).toHaveLength(3);

    fireEvent.press(screen.getByText('Go to Home'));
    expect(navigationRef.getCurrentRoute()?.name).toBe(ScreenNames.HOME_TAB);
  });

  it('keeps the figures under one lasting banner at the top of the report when a refresh fails, with no toast', async () => {
    renderStats();
    await settle();

    fail.breakdown = failure(500);
    fail.summary = failure(500);
    await refreshOnReturn();

    expect(screen.getByText(STALE_BANNER)).toBeTruthy();
    expect(within(screen.getByTestId('stats-report')).getByText(STALE_BANNER)).toBeTruthy();
    expect(screen.UNSAFE_getByType(RefreshBanner)).toBeTruthy();
    expect(toastCount()).toBe(0);
    expect(screen.getByText('Housing')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Close|Dismiss/ })).toBeNull();
    await act(async () => jest.advanceTimersByTimeAsync(10_000));
    expect(screen.getByText(STALE_BANNER)).toBeTruthy();

    delete fail.breakdown;
    delete fail.summary;
    fireEvent.press(bannerRetry());
    await settle();
    await afterExit();

    expect(screen.queryByText(STALE_BANNER)).toBeNull();
    expect(toastCount()).toBe(0);
  });

  it('keeps the banner and the old figures through Retry, busy, and offers Retry again after another failure', async () => {
    renderStats();
    await settle();

    fail.breakdown = failure(500);
    await refreshOnReturn();

    fireEvent.press(screen.getByText('By assignment'));
    await settle();
    expect(screen.getByText(STALE_BANNER)).toBeTruthy();

    let failAgain!: () => void;
    fail.breakdown = () => new Promise<never>((_, reject) => (failAgain = () => void failure(500)().catch(reject)));
    fireEvent.press(bannerRetry());
    await settle();

    expect(screen.getByText(STALE_BANNER)).toBeTruthy();
    expect(screen.getByText('Whole space')).toBeTruthy();
    expect(bannerRetry().props.accessibilityState).toMatchObject({ busy: true, disabled: true });

    await act(async () => failAgain());
    await settle();

    expect(screen.getByText(STALE_BANNER)).toBeTruthy();
    expect(bannerRetry().props.accessibilityState).toMatchObject({ busy: false, disabled: false });
    expect(toastCount()).toBe(0);
  });

  // Through the app's own HTTP client: only the transport answers 429.
  it.each<Block>(['summary', 'trend', 'breakdown'])(
    'keeps the figures under the one banner when the server rate-limits a refresh of the %s, with no toast',
    async (block) => {
      renderStats();
      await settle();

      fail[block] = failure(429);
      await refreshOnReturn();

      expect(statsRequests(block).length).toBeGreaterThan(1);
      expect(screen.UNSAFE_getAllByType(RefreshBanner)).toHaveLength(1);
      expect(screen.getByText(STALE_BANNER)).toBeTruthy();
      expect(screen.getByText('Housing')).toBeTruthy();
      expect(toastCount()).toBe(0);

      let failAgain!: () => void;
      fail[block] = () => new Promise<never>((_, reject) => (failAgain = () => void failure(429)().catch(reject)));
      fireEvent.press(bannerRetry());
      await settle();
      expect(bannerRetry().props.accessibilityState).toMatchObject({ busy: true });

      await act(async () => failAgain());
      await settle();
      expect(screen.UNSAFE_getAllByType(RefreshBanner)).toHaveLength(1);
      expect(bannerRetry().props.accessibilityState).toMatchObject({ busy: false });
      expect(toastCount()).toBe(0);

      delete fail[block];
      fireEvent.press(bannerRetry());
      await settle();
      await afterExit();
      expect(screen.queryByText(STALE_BANNER)).toBeNull();
      expect(toastCount()).toBe(0);
    },
  );

  it('takes the banner away when another period is picked, never over the new period', async () => {
    renderStats();
    await settle();

    fail.breakdown = failure(500);
    await refreshOnReturn();
    expect(screen.getByText(STALE_BANNER)).toBeTruthy();

    fireEvent.press(screen.getByText('Week'));
    expect(screen.queryByText(STALE_BANNER)).toBeNull();
    await settle();

    expect(screen.queryByText(STALE_BANNER)).toBeNull();
    expect(screen.getByText('Couldn’t load the breakdown')).toBeTruthy();
    expect(toastCount()).toBe(0);
  });

  it("opens a category row's transactions inside Stats and comes back to the same overview with one tap", async () => {
    renderStats();
    await settle();
    fireEvent.press(screen.getByText('Show all categories'));
    fireEvent.press(screen.getByText('Other'));
    mockedRequest.mockClear();

    const { period } = fixture.breakdown.expense;
    fireEvent.press(screen.getByText('Gifts'));
    await settle();

    expect(currentRouteName()).toBe(ScreenNames.STATS_TRANSACTIONS_SCREEN);
    expect(focusedTab()).toBe(ScreenNames.STATS_TAB);
    expect(shownFilter()).toEqual({
      spaceId: 1,
      name: 'Gifts',
      icon: 'gifts',
      color: 'clay',
      fromDate: period.start_date,
      toDate: period.actual_end_date,
      transactionType: 'expense',
      kind: 'regular',
      categoryId: 10,
    });
    expect(feedParams()).toEqual([
      {
        from_date: period.start_date,
        to_date: period.actual_end_date,
        transaction_type: 'expense',
        kind: 'regular',
        category_id: 10,
      },
    ]);
    expect(within(screen.getByTestId('applied-filter')).getByText('Gifts')).toBeTruthy();

    await backToStats();

    expect(currentRouteName()).toBe(ScreenNames.STATS_OVERVIEW_SCREEN);
    expect(statsStack()).toEqual([ScreenNames.STATS_OVERVIEW_SCREEN]);
    expect(screen.getByText('Gifts')).toBeTruthy();
    expect(screen.queryByTestId('applied-filter')).toBeNull();
    expect(statsRequests()).toHaveLength(0);
  });

  it("opens an expense category's transactions, while Other only expands", async () => {
    renderStats();
    await settle();
    mockedRequest.mockClear();

    fireEvent.press(screen.getByText('Show all categories'));
    fireEvent.press(screen.getByText('Other'));
    await settle();

    expect(currentRouteName()).toBe(ScreenNames.STATS_OVERVIEW_SCREEN);
    expect(screen.getByText('Gifts')).toBeTruthy();
    expect(feedParams()).toEqual([]);

    const housing = fixture.breakdown.expense.by_category.primary_items.find(({ name }) => name === 'Housing')!;
    fireEvent.press(screen.getByText('Housing'));
    await settle();

    expect(currentRouteName()).toBe(ScreenNames.STATS_TRANSACTIONS_SCREEN);
    expect(feedParams()).toEqual([
      expect.objectContaining({ transaction_type: 'expense', kind: 'regular', category_id: housing.id }),
    ]);
    expect(feedParams()[0]).not.toHaveProperty('assignment');
    const context = within(screen.getByTestId('applied-filter'));
    expect(context.getByText('Expenses')).toBeTruthy();
    expect(context.getByText('Housing')).toBeTruthy();
  });

  it("keeps History and a row's transactions independent of each other", async () => {
    renderStats();
    await settle();
    fireEvent.press(screen.getByText('Housing'));
    await settle();
    const selection = shownFilter();
    mockedRequest.mockClear();

    act(() => navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB));
    await settle();

    expect(navigationRef.getCurrentRoute()?.params).toBeUndefined();
    const [history] = feedParams();
    expect(history).toEqual({ from_date: '2026-09-01', to_date: '2026-09-30' });
    expect(screen.getByRole('button', { name: 'Search transactions' })).toBeTruthy();

    fireEvent.press(screen.getByLabelText(/\. Change period$/));
    await settle();
    fireEvent.press(screen.getByText('Year'));
    fireEvent.press(screen.getByText('Apply period'));
    await settle();
    const requests = feedParams();
    expect(requests.every((params) => !('category_id' in params!) && !('kind' in params!))).toBe(true);
    expect(requests.at(-1)).toMatchObject({ from_date: '2026-01-01' });

    act(() => navigationRef.navigate(ScreenNames.STATS_TAB));
    await settle();

    expect(currentRouteName()).toBe(ScreenNames.STATS_TRANSACTIONS_SCREEN);
    expect(shownFilter()).toEqual(selection);
    expect(within(screen.getByTestId('applied-filter')).getByText('Housing')).toBeTruthy();
    expect(feedParams()).toHaveLength(requests.length);

    await backToStats();
    act(() => navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB));
    await settle();

    expect(feedParams()).toHaveLength(requests.length);
    expect(feedParams().at(-1)).toMatchObject({ from_date: '2026-01-01' });
  });

  it("opens an assignment row's regular income, comes back to the same view and opens another row", async () => {
    renderStats();
    await settle();
    fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    await settle();
    fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));
    mockedRequest.mockClear();

    const { period, by_assignment: byAssignment } = fixture.breakdown.income;
    const [first, second] = byAssignment.primary_items;
    const filterOf = (name: string, assignment: string) => ({
      spaceId: 1,
      name,
      fromDate: period.start_date,
      toDate: period.actual_end_date,
      transactionType: 'income',
      kind: 'regular',
      assignment,
    });

    expect([first.key, second.key]).toEqual(['member:1', 'unassigned']);
    fireEvent.press(screen.getByText('You'));
    await settle();
    expect(shownFilter()).toEqual(filterOf('You', 'member:1'));
    expect(feedParams().at(-1)).toMatchObject({ transaction_type: 'income', kind: 'regular', assignment: 'member:1' });

    await backToStats();

    expect(screen.getByRole('tab', { name: 'Income' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('radio', { name: 'By assignment' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByRole('adjustable').props.accessibilityValue.text).toBe(
      'Income · September, $4,050.00, 2 assignments',
    );
    expect(statsRequests()).toHaveLength(0);

    fireEvent.press(screen.getByText('No member assigned'));
    await settle();

    expect(statsStack()).toEqual([ScreenNames.STATS_OVERVIEW_SCREEN, ScreenNames.STATS_TRANSACTIONS_SCREEN]);
    expect(shownFilter()).toEqual(filterOf('No member assigned', 'unassigned'));
    expect(feedParams().at(-1)).toMatchObject({ assignment: 'unassigned' });
    expect(feedParams().at(-1)).not.toHaveProperty('category_id');
  });

  describe("a row's transactions after the space changes", () => {
    const openHousing = async () => {
      const view = renderStats();
      await settle();
      fireEvent.press(screen.getByText('Housing'));
      await settle();
      expect(screen.getByTestId('applied-filter')).toBeTruthy();
      mockedRequest.mockClear();

      return view;
    };

    it('are discarded on the spot, with the overview of the new space in their place', async () => {
      const { store } = await openHousing();

      act(() => {
        store.dispatch(activateSpace(2));
      });
      await settle();

      expect(statsStack()).toEqual([ScreenNames.STATS_OVERVIEW_SCREEN]);
      expect(currentRouteName()).toBe(ScreenNames.STATS_OVERVIEW_SCREEN);
      expect(screen.queryByTestId('applied-filter')).toBeNull();
      expect(feedParams()).toEqual([]);
    });

    it('never come back, even once their own space is active again, and leave another tab in focus', async () => {
      const { store } = await openHousing();
      act(() => navigationRef.navigate(ScreenNames.HOME_TAB));

      act(() => {
        store.dispatch(activateSpace(2));
      });
      await settle();

      expect(focusedTab()).toBe(ScreenNames.HOME_TAB);
      expect(statsStack()).toEqual([ScreenNames.STATS_OVERVIEW_SCREEN]);

      act(() => {
        store.dispatch(activateSpace(1));
      });
      await settle();
      act(() => navigationRef.navigate(ScreenNames.STATS_TAB));
      await settle();

      expect(currentRouteName()).toBe(ScreenNames.STATS_OVERVIEW_SCREEN);
      expect(screen.queryByTestId('applied-filter')).toBeNull();
      expect(feedParams()).toEqual([]);
    });

    it('are discarded when no space is left active', async () => {
      const { store } = await openHousing();

      act(() => {
        store.dispatch(activateSpace(null));
      });
      await settle();

      expect(statsStack()).toEqual([ScreenNames.STATS_OVERVIEW_SCREEN]);
      expect(screen.queryByTestId('applied-filter')).toBeNull();
      expect(feedParams()).toEqual([]);
    });
  });

  describe('without a space', () => {
    it('waits on placeholders while the spaces list is on its way', async () => {
      respondSpaces = () => new Promise(() => {});
      renderStats({ spaceId: null });
      await settle();

      expect(screen.getAllByTestId('block-placeholder').length).toBeGreaterThan(0);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(statsRequests()).toHaveLength(0);
    });

    it('offers to load the spaces again when the list failed, then shows the stats', async () => {
      respondSpaces = failure(503);
      renderStats({ spaceId: null });
      await settle();

      expect(screen.getByText('Couldn’t load your spaces')).toBeTruthy();
      expect(screen.getByText(/^Error 503 · /)).toBeTruthy();
      expect(screen.queryByTestId('block-placeholder')).toBeNull();

      expect(statsRequests()).toHaveLength(0);

      respondSpaces = () => Promise.resolve({ data: [personal] });
      fireEvent.press(screen.getByText('Retry'));
      await settle();

      expect(spacesRequests()).toHaveLength(2);
      expect(statsRequests().sort()).toEqual([
        '/spaces/1/statistics/breakdown',
        '/spaces/1/statistics/summary',
        '/spaces/1/statistics/trend',
      ]);
      expect(screen.queryByText('Couldn’t load your spaces')).toBeNull();
      expect(screen.queryByTestId('block-placeholder')).toBeNull();
      expect(screen.getByText('Housing')).toBeTruthy();
    });

    it('asks to choose a space when the list has some but none is selected', async () => {
      respondSpaces = () => Promise.resolve({ data: [personal] });
      const { store } = renderStats({ spaceId: null });
      await settle();
      act(() => {
        store.dispatch(activateSpace(null));
      });

      expect(screen.getByText('No space selected')).toBeTruthy();
      expect(screen.getByText('Choose a space')).toBeTruthy();
      expect(screen.queryByTestId('block-placeholder')).toBeNull();
    });

    it('leads to creating a space when there is none', async () => {
      renderStats({ spaceId: null });
      await settle();

      expect(screen.getByText('No space yet')).toBeTruthy();
      expect(screen.getByText('Create a space')).toBeTruthy();
      expect(screen.queryByTestId('block-placeholder')).toBeNull();
      expect(statsRequests()).toHaveLength(0);
    });
  });

  describe('regression chains', () => {
    it('on the server clock, a new transaction still brings new figures', async () => {
      serverNow = '2026-09-27T00:00:00.000Z';
      const { store } = renderStats();
      await settle();

      expect(statsCalls('summary').map(({ params }) => params?.as_of)).toEqual([expect.any(String), undefined]);
      expect(lastParams('trend')?.as_of).toBe(serverNow);
      expect(screen.getAllByText('$2,864.40').length).toBeGreaterThan(0);

      serverNow = '2026-09-27T00:05:00.000Z';
      fixture = STATS_FIXTURES.august;
      await act(async () => {
        await store.dispatch(
          transactionApi.endpoints.createTransaction.initiate({
            spaceId: 1,
            idempotencyKey: 'key-1',
            data: {
              assignment: { kind: 'space' },
              category_id: 1,
              transaction_type: TransactionType.EXPENSE,
              amount: '242.35',
              date: serverNow!.slice(0, 10),
              time_zone: 'UTC',
            },
          }),
        );
      });
      await settle();

      expect(statsCalls('summary')).toHaveLength(3);
      expect(lastParams('summary')?.as_of).toBeUndefined();
      expect(lastParams('trend')?.as_of).toBe(serverNow);
      expect(lastParams('breakdown')?.as_of).toBe(serverNow);
      expect(screen.getAllByText('$3,106.75').length).toBeGreaterThan(0);
      expect(screen.queryByText('$2,864.40')).toBeNull();
    });

    it('opens a past month from the picker as a Month with its comparison', async () => {
      fixtureFor = (config) => (config.params?.anchor_date === '2026-08-01' ? STATS_FIXTURES.august : fixture);
      renderStats();
      await settle();

      fireEvent.press(screen.getByText('1–30 Sep 2026'));
      fireEvent.press(screen.getByLabelText('Previous month'));
      fireEvent.press(screen.getByText('Apply period'));
      await settle();

      const params = lastParams('summary');
      expect(params).toMatchObject({ period: 'month', anchor_date: '2026-08-01' });
      expect(params).not.toHaveProperty('from_date');
      expect(lastParams('trend')).toEqual(params);
      expect(lastParams('breakdown')).toEqual({ ...params, transaction_type: 'expense' });

      expect(screen.getByText('1–31 Aug 2026')).toBeTruthy();
      expect(screen.queryByText('Reset')).toBeNull();
      expect(screen.getByText('August net')).toBeTruthy();
      expect(screen.getByText(/^Compared with Jul/)).toBeTruthy();
      expect(screen.queryByText(/^No comparison/)).toBeNull();
    });
  });
});
