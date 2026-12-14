import type { ReactNode, Ref } from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ScrollView, SectionList, StyleSheet, VirtualizedList } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import { bindTestSession } from '@api/testing';
import { baseApi, spaceTags } from '@redux/api/baseApi';
import { createAppStore } from '@redux/Store';
import { withProfile } from '@redux/state/profile/fixtures';
import { activateSpace } from '@redux/state/space/thunks';
import { transactionApi } from '@redux/state/transaction/api';
import { feedDto, transactionDto } from '@redux/state/transaction/fixtures';
import { deleteTransaction } from '@redux/state/transactionFlow/thunks';
import { mapTransaction } from '@api/models';
import { ScreenNames, TransactionType } from '@shared/enums';
import { colorThemes } from '@shared/theme';
import type { MainTabParamList } from '@shared/types';
import { hexToRgba } from '@shared/utils';
import { Fab, RefreshBanner } from '@components';
import { REFRESH_FAILED_TEXT } from '@components/RefreshBanner/RefreshBanner';
import { toastCount, withToasts } from '@components/Toast/testing';
import TransactionsScreen from './TransactionsScreen';
import { MeasuredCell } from './components/TransactionsList/useListGeometry';

const { colors } = colorThemes.light;

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const { Pressable, ScrollView, View } = jest.requireActual('react-native');

  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    { children, onDismiss }: { children: ReactNode; onDismiss?: () => void },
    ref: Ref<unknown>,
  ) {
    const [isOpen, setOpen] = React.useState(false);
    React.useImperativeHandle(ref, () => ({
      present: () => setOpen(true),
      dismiss: () => {
        setOpen(false);
        onDismiss?.();
      },
    }));

    // A swipe or the backdrop: the sheet closes without its owner asking.
    const closeByItself = () => {
      setOpen(false);
      onDismiss?.();
    };

    return isOpen ? (
      <>
        {children}
        <Pressable testID="sheet-closes-itself" onPress={closeByItself} />
      </>
    ) : null;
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
  params?: Record<string, string | number | undefined>;
}

const FEED = '/spaces/1/transactions/feed';

const Tab = createBottomTabNavigator<MainTabParamList>();
const navigationRef = createNavigationContainerRef<MainTabParamList>();

const august = '2026-08-12';
const taxi = transactionDto({
  id: 'tx-aug',
  date: august,
  category: { ...transactionDto().category, name: 'Taxi' },
});

// The toast reads the insets; none, so the list's own layout is as without a provider.
const METRICS = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const renderTransactions = (params: MainTabParamList[ScreenNames.TRANSACTIONS_TAB]) => {
  const store = createAppStore();
  bindTestSession(store);
  withProfile(store);
  store.dispatch(activateSpace(1));

  render(
    <Provider store={store}>
      <SafeAreaProvider initialMetrics={METRICS}>
        {withToasts(
          <NavigationContainer ref={navigationRef}>
            <Tab.Navigator initialRouteName={ScreenNames.TRANSACTIONS_TAB} screenOptions={{ headerShown: false }}>
              <Tab.Screen name={ScreenNames.HOME_TAB} component={() => null} />
              <Tab.Screen name={ScreenNames.TRANSACTIONS_TAB} component={TransactionsScreen} initialParams={params} />
            </Tab.Navigator>
          </NavigationContainer>,
        )}
      </SafeAreaProvider>
    </Provider>,
  );

  return store;
};

const listRequests = () =>
  mockedRequest.mock.calls.map(([config]: [RequestConfig]) => config).filter(({ url }) => url === FEED);

const settle = () => act(async () => jest.advanceTimersByTimeAsync(10));

// The period is picked in its sheet, opened from the period chip on the header.
const pickPeriod = async (unit: 'Week' | 'Month' | 'Year') => {
  fireEvent.press(screen.getByLabelText(/\. Change period$/));
  await settle();
  fireEvent.press(screen.getByText(unit));
  fireEvent.press(screen.getByText('Apply period'));
};

// Where each scroll lands, read through SectionList's own index arithmetic: a row's id, or a day's header.
const spyLandings = () => {
  const landings: { id: string; viewPosition?: number }[] = [];
  const spy = jest.spyOn(VirtualizedList.prototype, 'scrollToIndex').mockImplementation(function (
    this: VirtualizedList<unknown>,
    { index, viewPosition },
  ) {
    const item = this.props.getItem?.(this.props.data, index) as { id?: string } | undefined;
    landings.push({ id: item?.id ?? 'header', viewPosition });
  });

  return { landings, restore: () => spy.mockRestore() };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
    if (url !== FEED) return Promise.resolve({ data: null });

    return Promise.resolve({ data: feedDto(params?.from_date === '2026-08-01' ? [taxi] : []) });
  });
});

describe('TransactionsScreen', () => {
  describe('filters', () => {
    const assignees = {
      members: [
        { key: 'member:1', user_id: 1, name: 'Anna', status: 'member' },
        { key: 'member:31', user_id: 31, name: 'Lena', status: 'member' },
      ],
      former_members: [{ key: 'member:40', user_id: 40, name: 'Mark', status: 'former_member' }],
      has_deleted_members: false,
    };

    beforeEach(() => {
      mockedRequest.mockImplementation(({ url }: RequestConfig) =>
        Promise.resolve({ data: url.endsWith('/assignees') ? assignees : url === FEED ? feedDto([taxi]) : null }),
      );
    });

    const openFilters = (name: string | RegExp = /^Filters, /) => fireEvent.press(screen.getByRole('button', { name }));
    const option = (name: string | RegExp, selected = false) => screen.getByRole('button', { name, selected });
    const type = (name: string, selected = false) => screen.getByRole('tab', { name, selected });

    it("opens on Home's month, type and assignment, counts them on Filters, and changes each on its own", async () => {
      renderTransactions({
        focus: {
          spaceId: 1,
          month: august,
          transactionType: TransactionType.EXPENSE,
          assignment: 'member:31',
          assignmentName: 'Lena',
        },
      });
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({
        from_date: '2026-08-01',
        transaction_type: 'expense',
        kind: 'regular',
        assignment: 'member:31',
      });
      expect(navigationRef.getCurrentRoute()?.params).toEqual({});

      openFilters('Filters, 2 active');
      expect(screen.getByText('2 filters on · changes apply at once')).toBeTruthy();
      expect(type('Expenses', true)).toBeTruthy();
      expect(option('Lena', true)).toBeTruthy();

      fireEvent.press(option(/^All transactions/));
      await settle();
      expect(listRequests().at(-1)?.params).not.toHaveProperty('assignment');
      expect(listRequests().at(-1)?.params).toMatchObject({ transaction_type: 'expense' });
      expect(screen.getByText('1 filter on · changes apply at once')).toBeTruthy();

      fireEvent.press(type('All'));
      await settle();
      expect(listRequests().at(-1)?.params).not.toHaveProperty('transaction_type');
      expect(screen.getByText('Changes apply at once')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Filters, none active' })).toBeTruthy();
    });

    it('narrows to a person, the whole space or a former member from the Assigned to choices', async () => {
      renderTransactions(undefined);
      await settle();

      openFilters('Filters, none active');
      expect(screen.getByText('Assigned to')).toBeTruthy();
      expect(screen.getByText('You')).toBeTruthy();
      expect(screen.getByText('Former members')).toBeTruthy();
      fireEvent.press(screen.getByText('Whole space'));
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ assignment: 'space' });

      fireEvent.press(screen.getByText('Mark · Former member'));
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({ assignment: 'member:40' });
      expect(option(/^Mark/, true)).toBeTruthy();
    });

    it('applies a type at once, keeps the sheet open on it, and goes back to all types', async () => {
      renderTransactions(undefined);
      await settle();

      openFilters();
      expect(type('All', true)).toBeTruthy();
      fireEvent.press(type('Expenses'));
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ transaction_type: 'expense' });
      expect(type('Expenses', true)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Filters, 1 active' })).toBeTruthy();

      fireEvent.press(type('Income'));
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({ transaction_type: 'income' });

      fireEvent.press(type('All'));
      await settle();
      expect(listRequests().at(-1)?.params).not.toHaveProperty('transaction_type');
    });

    it('applies an assignment, shows it chosen on the next opening, and goes back to all transactions', async () => {
      renderTransactions(undefined);
      await settle();

      openFilters();
      fireEvent.press(option('Lena'));
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({ assignment: 'member:31' });

      fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      await settle();
      expect(screen.queryByText('Assigned to')).toBeNull();

      openFilters('Filters, 1 active');
      expect(option('Lena', true)).toBeTruthy();
      fireEvent.press(option(/^All transactions/));
      await settle();
      expect(listRequests().at(-1)?.params).not.toHaveProperty('assignment');
    });

    it('keeps the other filter when one of them changes', async () => {
      renderTransactions(undefined);
      await settle();

      openFilters();
      fireEvent.press(type('Expenses'));
      await settle();
      fireEvent.press(option(/^Whole space/));
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({ transaction_type: 'expense', assignment: 'space' });

      fireEvent.press(type('All'));
      await settle();
      expect(listRequests().at(-1)?.params).not.toHaveProperty('transaction_type');
      expect(listRequests().at(-1)?.params).toMatchObject({ assignment: 'space' });
    });

    it('clears both filters from the sheet, which then offers Clear filters no more', async () => {
      renderTransactions({
        focus: { spaceId: 1, month: august, transactionType: TransactionType.INCOME, assignment: 'space' },
      });
      await settle();

      openFilters('Filters, 2 active');
      fireEvent.press(screen.getByText('Clear filters'));
      await settle();

      expect(listRequests().at(-1)?.params).not.toHaveProperty('transaction_type');
      expect(listRequests().at(-1)?.params).not.toHaveProperty('assignment');
      expect(type('All', true)).toBeTruthy();
      expect(option(/^All transactions/, true)).toBeTruthy();
      expect(screen.queryByText('Clear filters')).toBeNull();
    });

    it('shows choices that change while the sheet is open', async () => {
      const store = renderTransactions(undefined);
      await settle();
      openFilters();
      expect(screen.queryByText('Olga')).toBeNull();

      mockedRequest.mockImplementation(({ url }: RequestConfig) =>
        Promise.resolve({
          data: url.endsWith('/assignees')
            ? {
                ...assignees,
                members: [...assignees.members, { key: 'member:50', user_id: 50, name: 'Olga', status: 'member' }],
              }
            : url === FEED
              ? feedDto([taxi])
              : null,
        }),
      );
      act(() => {
        store.dispatch(baseApi.util.invalidateTags(spaceTags(1, 'Members')));
      });
      await settle();

      fireEvent.press(option('Olga'));
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({ assignment: 'member:50' });
    });

    it('leaves the filters as they were when the sheet is swiped away, and opens again', async () => {
      renderTransactions({
        focus: {
          spaceId: 1,
          month: august,
          transactionType: TransactionType.EXPENSE,
          assignment: 'member:31',
          assignmentName: 'Lena',
        },
      });
      await settle();
      const requests = listRequests().length;

      openFilters('Filters, 2 active');
      expect(option('You')).toBeTruthy();
      fireEvent.press(screen.getByTestId('sheet-closes-itself'));
      await settle();

      expect(screen.queryByRole('button', { name: 'You' })).toBeNull();
      expect(listRequests()).toHaveLength(requests);
      expect(screen.getByRole('button', { name: 'Filters, 2 active' })).toBeTruthy();

      openFilters('Filters, 2 active');
      expect(option('You')).toBeTruthy();
    });

    it('opens a record shown from elsewhere around it, unfiltered, even when the filtered list had it', async () => {
      const newer = transactionDto({ id: 'tx-newer', date: '2026-08-30' });
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url.endsWith('/assignees')) return Promise.resolve({ data: assignees });
        if (url !== FEED) return Promise.resolve({ data: null });
        // Unfiltered, the month's first page ends before the record.
        const rows = params?.assignment || params?.around_id ? [taxi] : [newer];
        return Promise.resolve({ data: feedDto(rows) });
      });
      renderTransactions({ focus: { spaceId: 1, month: august, assignment: 'member:31', assignmentName: 'Lena' } });
      await settle();
      expect(screen.getByText('Taxi')).toBeTruthy();

      const { landings, restore } = spyLandings();
      act(() =>
        navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB, {
          reveal: { spaceId: 1, transactionId: 'tx-aug', date: august },
        }),
      );
      await settle();

      expect(listRequests().at(-1)?.params).toEqual({
        from_date: '2026-08-01',
        to_date: '2026-08-31',
        around_id: 'tx-aug',
      });
      expect(screen.getByRole('button', { name: 'Filters, none active' })).toBeTruthy();
      expect(screen.getByText('Taxi')).toBeTruthy();
      expect(landings.at(-1)).toEqual({ id: 'tx-aug', viewPosition: 0.4 });
      restore();
    });

    it('says nothing matches the filters, and clears them', async () => {
      mockedRequest.mockImplementation(({ url }: RequestConfig) =>
        Promise.resolve({ data: url.endsWith('/assignees') ? assignees : url === FEED ? feedDto([]) : null }),
      );
      renderTransactions({
        focus: { spaceId: 1, month: august, assignment: 'unassigned', assignmentName: 'No member assigned' },
      });
      await settle();

      expect(screen.getByText('Nothing matches these filters')).toBeTruthy();
      fireEvent.press(screen.getByText('Clear filters'));
      await settle();
      expect(listRequests().at(-1)?.params).not.toHaveProperty('assignment');
    });
  });

  it("opens a revealed record's month around it and takes the request off the route", async () => {
    renderTransactions({
      reveal: { spaceId: 1, transactionId: 'tx-aug', date: august },
    });
    await settle();

    expect(listRequests().at(-1)?.params).toEqual({
      from_date: '2026-08-01',
      to_date: '2026-08-31',
      around_id: 'tx-aug',
    });
    expect(screen.getByText('Taxi')).toBeTruthy();
    expect(navigationRef.getCurrentRoute()?.params).toEqual({ reveal: undefined });
  });

  it('lands on a revealed row once it is measured, and fades it only after it has been on screen', async () => {
    const { landings, restore } = spyLandings();
    renderTransactions({ reveal: { spaceId: 1, transactionId: 'tx-aug', date: august } });
    await settle();

    const list = screen.UNSAFE_getByType(SectionList);
    const ancestors = () => {
      const nodes = [];
      for (let node = screen.getByText('Taxi').parent; node; node = node.parent) nodes.push(node);
      return nodes;
    };
    const isLit = () =>
      ancestors().some(
        (node) => StyleSheet.flatten(node.props.style)?.backgroundColor === hexToRgba(colors.accent, 0.14),
      );
    const cell = screen
      .UNSAFE_getAllByType(MeasuredCell)
      .find(({ props }) => (props.item as { id?: string }).id === 'tx-aug')!;
    const scrollTo = jest.fn();
    const getScrollResponder = jest
      .spyOn(SectionList.prototype, 'getScrollResponder')
      .mockImplementation(() => ({ scrollTo }) as unknown as ReturnType<SectionList['getScrollResponder']>);

    expect(landings).toEqual([{ id: 'tx-aug', viewPosition: 0.4 }]);
    act(() => list.props.onScrollToIndexFailed({ index: 1, highestMeasuredFrameIndex: 0, averageItemLength: 70 }));
    act(() => list.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 667 } } }));
    fireEvent(cell.children[0] as ReactTestInstance, 'layout', {
      nativeEvent: { layout: { x: 0, y: 900, width: 375, height: 70 } },
    });
    const contentTop: number = list.props.scrollIndicatorInsets.top;
    const landedY = 900 - (contentTop + 0.4 * (667 - contentTop - 70));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: landedY, animated: true });
    getScrollResponder.mockRestore();

    await act(async () => jest.advanceTimersByTimeAsync(5000));
    expect(isLit()).toBe(true);

    act(() => list.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: landedY } } }));
    act(() => list.props.onViewableItemsChanged({ viewableItems: [{ item: mapTransaction(taxi), isViewable: true }] }));
    await act(async () => jest.advanceTimersByTimeAsync(2500));
    expect(isLit()).toBe(false);
    restore();
  });

  it('ignores a reveal meant for another space', async () => {
    renderTransactions({ reveal: { spaceId: 2, transactionId: 'tx-aug', date: august } });
    await settle();

    expect(listRequests().every(({ params }) => params?.from_date === '2026-09-01')).toBe(true);
  });

  it('drops a day once its last row is deleted, then picks the empty state for the whole history', async () => {
    const today = transactionDto({ id: 'tx-today', date: '2026-09-28' });
    const earlier = transactionDto({ id: 'tx-earlier', date: '2026-09-20' });
    let rows = [today, earlier];
    mockedRequest.mockImplementation(({ url }: RequestConfig & { method?: string }) => {
      if (url === FEED) return Promise.resolve({ data: feedDto(rows) });
      if (url === '/spaces/1/transactions/latest') return Promise.resolve({ data: rows[0] ?? null });
      return Promise.resolve({ data: true });
    });

    const store = renderTransactions(undefined);
    await settle();
    expect(screen.getByText('Sep 20')).toBeTruthy();

    rows = [today];
    await act(async () => {
      await store.dispatch(deleteTransaction({ spaceId: 1, transaction: mapTransaction(earlier) }));
    });
    await settle();
    expect(screen.queryByText('Sep 20')).toBeNull();
    expect(screen.getByText('Today')).toBeTruthy();

    rows = [];
    await act(async () => {
      await store.dispatch(deleteTransaction({ spaceId: 1, transaction: mapTransaction(today) }));
    });
    await settle();
    expect(screen.queryByText('Today')).toBeNull();
    expect(screen.getByText('No transactions yet')).toBeTruthy();
  });

  it('keeps the title, the period and the filters above the list, with the totals and the rows inside it', async () => {
    mockedRequest.mockImplementation(({ url }: RequestConfig) =>
      Promise.resolve({ data: url === FEED ? feedDto([taxi]) : null }),
    );
    renderTransactions(undefined);
    await settle();
    const list = within(screen.getByTestId('transactions-list'));

    expect(list.getByText('Taxi')).toBeTruthy();
    expect(list.getByText('Income')).toBeTruthy();
    expect(list.queryByTestId('search-status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Search transactions' })).toBeTruthy();
    expect(screen.getByText('History')).toBeTruthy();
    expect(list.queryByText('History')).toBeNull();
    expect(list.queryByRole('button', { name: 'Search transactions' })).toBeNull();
    expect(list.queryByLabelText(/\. Change period$/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Filters, none active' })).toBeTruthy();
    expect(list.queryByRole('button', { name: 'Filters, none active' })).toBeNull();
  });

  it('changes the period from its chip on the header and goes back to the month the same way', async () => {
    renderTransactions(undefined);
    await settle();
    expect(screen.getByLabelText(/\. Change period$/)).toBeTruthy();

    await pickPeriod('Year');
    await settle();
    expect(listRequests().at(-1)?.params).toMatchObject({ from_date: '2026-01-01' });

    await pickPeriod('Month');
    await settle();
    expect(listRequests().at(-1)?.params).not.toMatchObject({ from_date: '2026-01-01' });
  });

  it('says a refresh failed in the neutral banner while it keeps the rows it had, and keeps it busy through Retry', async () => {
    let failList = false;
    mockedRequest.mockImplementation(({ url }: RequestConfig) => {
      if (url !== FEED) return Promise.resolve({ data: null });
      return failList
        ? Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'boom' } } })
        : Promise.resolve({ data: feedDto([taxi]) });
    });

    const store = renderTransactions(undefined);
    await settle();
    expect(screen.getByText('Taxi')).toBeTruthy();

    failList = true;
    act(() => {
      store.dispatch(baseApi.util.invalidateTags(spaceTags(1, 'Transactions')));
    });
    await settle();
    expect(screen.getByText('Taxi')).toBeTruthy();
    expect(screen.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
    expect(screen.UNSAFE_getByType(RefreshBanner)).toBeTruthy();

    failList = false;
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('button', { name: 'Retry' }).props.accessibilityState).toMatchObject({ busy: true });
    await settle();
    expect(screen.queryByText(REFRESH_FAILED_TEXT)).toBeNull();
  });

  // Through the app's own HTTP client: only the transport answers 429.
  it('keeps the rows under the one banner when the server rate-limits a refresh, with no toast, until Retry succeeds', async () => {
    let answerList = () => Promise.resolve({ data: feedDto([taxi]) });
    mockedRequest.mockImplementation(({ url }: RequestConfig) =>
      url === FEED ? answerList() : Promise.resolve({ data: null }),
    );
    const tooManyRequests = () =>
      Promise.reject({ response: { status: 429, data: { statusCode: 429, message: 'Slow down' } } });

    const store = renderTransactions(undefined);
    await settle();
    expect(screen.getByText('Taxi')).toBeTruthy();

    answerList = tooManyRequests;
    act(() => {
      store.dispatch(baseApi.util.invalidateTags(spaceTags(1, 'Transactions')));
    });
    await settle();
    expect(listRequests()).toHaveLength(2);
    expect(screen.getByText('Taxi')).toBeTruthy();
    expect(screen.UNSAFE_getAllByType(RefreshBanner)).toHaveLength(1);
    expect(screen.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
    expect(toastCount()).toBe(0);

    let failAgain: () => void = () => {};
    answerList = () => new Promise((_resolve, reject) => (failAgain = () => void tooManyRequests().catch(reject)));
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Retry' }).props.accessibilityState).toMatchObject({ busy: true });
    await act(async () => failAgain());
    await settle();
    expect(screen.getByText('Taxi')).toBeTruthy();
    expect(screen.UNSAFE_getAllByType(RefreshBanner)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Retry' }).props.accessibilityState).toMatchObject({ busy: false });
    expect(toastCount()).toBe(0);

    answerList = () => Promise.resolve({ data: feedDto([taxi]) });
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await settle();
    expect(screen.queryByText(REFRESH_FAILED_TEXT)).toBeNull();
    expect(toastCount()).toBe(0);
  });

  it('shows each day with the server total and loads older rows at the end of the list', async () => {
    const september = (id: string, day: number) =>
      transactionDto({ id, date: `2026-09-${String(day).padStart(2, '0')}`, description: id });
    let failNext = true;
    mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
      if (url !== FEED) return Promise.resolve({ data: null });
      if (!params?.cursor)
        return Promise.resolve({
          data: feedDto([september('first', 20)], {
            day_totals: [{ date: '2026-09-20', net: '-31.50' }],
            page_info: { next_cursor: 'c1', previous_cursor: null },
          }),
        });
      return failNext
        ? Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'boom' } } })
        : Promise.resolve({
            data: feedDto([september('second', 20), september('third', 3)], {
              day_totals: [
                { date: '2026-09-20', net: '-31.50' },
                { date: '2026-09-03', net: '0.00' },
              ],
            }),
          });
    });

    renderTransactions(undefined);
    await settle();
    expect(screen.getByText('Sep 20')).toBeTruthy();
    expect(screen.getByText(/^−31\.50/)).toBeTruthy();

    act(() => screen.UNSAFE_getByType(SectionList).props.onEndReached());
    await settle();
    expect(screen.getByText('Couldn’t load more')).toBeTruthy();
    expect(screen.getAllByText('Sep 20')).toHaveLength(1);

    failNext = false;
    fireEvent.press(screen.getByText('Retry'));
    await settle();
    expect(listRequests().filter(({ params }) => params?.cursor === 'c1')).toHaveLength(2);
    expect(screen.getAllByText('Sep 20')).toHaveLength(1);
    expect(screen.getByText('second')).toBeTruthy();
    expect(screen.getByText('Sep 3')).toBeTruthy();
    expect(screen.queryByText('Couldn’t load more')).toBeNull();
  });

  it('opens the month at the revealed row and reads newer rows above it on the way up', async () => {
    const newer = transactionDto({ id: 'tx-newer', date: '2026-08-20' });
    mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
      if (url !== FEED) return Promise.resolve({ data: null });

      return Promise.resolve({
        data: params?.cursor
          ? feedDto([newer], { page_info: { next_cursor: 'n1', previous_cursor: null } })
          : feedDto([taxi], { page_info: { next_cursor: null, previous_cursor: 'p1' } }),
      });
    });

    renderTransactions({ reveal: { spaceId: 1, transactionId: 'tx-aug', date: august } });
    await settle();

    expect(listRequests().map(({ params }) => params?.around_id)).toEqual(['tx-aug']);
    expect(screen.getByText('Taxi')).toBeTruthy();

    act(() => screen.UNSAFE_getByType(SectionList).props.onStartReached());
    await settle();

    expect(listRequests().at(-1)?.params).toMatchObject({ cursor: 'p1' });
    expect(listRequests().at(-1)?.params).not.toHaveProperty('around_id');
    expect(screen.getByText('Aug 20')).toBeTruthy();

    await pickPeriod('Year');
    await settle();

    expect(listRequests().at(-1)?.params).not.toHaveProperty('around_id');
  });

  it('keeps ten pages while scrolling on, and reads the dropped newer ones again on the way back', async () => {
    const pageRow = (n: number) =>
      transactionDto({ id: `p${n}`, date: `2026-09-${String(25 - n).padStart(2, '0')}`, description: `row ${n}` });
    mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
      if (url !== FEED) return Promise.resolve({ data: null });
      const n = params?.cursor ? Number(String(params.cursor).slice(1)) : 0;

      return Promise.resolve({
        data: feedDto([pageRow(n)], {
          page_info: { next_cursor: `n${n + 1}`, previous_cursor: n > 0 ? `n${n - 1}` : null },
        }),
      });
    });

    renderTransactions(undefined);
    await settle();
    const list = () => screen.UNSAFE_getByType(SectionList);
    const listed = () =>
      list().props.sections.flatMap(({ data }: { data: { id: string }[] }) => data.map(({ id }) => id));
    // Natively the header (child 0) holds the top; the list's first rows (children 1 and 2) only once newer pages remain.
    const anchors = () => [
      list().props.maintainVisibleContentPosition,
      list().findByType(ScrollView).props.maintainVisibleContentPosition,
    ];
    expect(anchors()).toEqual([undefined, { minIndexForVisible: 0 }]);

    for (let page = 1; page <= 10; page += 1) {
      act(() => list().props.onEndReached());
      await settle();
    }

    expect(listed()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10']);
    expect(anchors()).toEqual([{ minIndexForVisible: 1 }, { minIndexForVisible: 2 }]);
    expect(screen.queryByTestId('history-loading-page')).toBeNull();

    act(() => list().props.onStartReached());
    await settle();

    expect(listRequests().at(-1)?.params?.cursor).toBe('n0');
    expect(listed()).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9']);
    expect(anchors()).toEqual([undefined, { minIndexForVisible: 0 }]);
  });

  describe('a record shown from elsewhere, and the list after a change', () => {
    const september = (id: string, day: number) =>
      transactionDto({ id, date: `2026-09-${String(day).padStart(2, '0')}`, description: id });
    const rows = [september('s1', 27), september('s2', 26), september('s3', 25)];
    const reveal = (transactionId: string, date: string) =>
      act(() => navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB, { reveal: { spaceId: 1, transactionId, date } }));

    it('scrolls to a record already listed without asking for it again', async () => {
      const { landings, restore } = spyLandings();
      mockedRequest.mockImplementation(({ url }: RequestConfig) =>
        Promise.resolve({ data: url === FEED ? feedDto(rows) : null }),
      );
      renderTransactions(undefined);
      await settle();
      const before = listRequests().length;

      reveal('s2', rows[1].date);
      await settle();

      expect(listRequests()).toHaveLength(before);
      expect(landings).toEqual([{ id: 's2', viewPosition: 0.4 }]);
      restore();
    });

    it('says a record is no longer there and shows its whole period', async () => {
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        if (params?.around_id)
          return Promise.reject({
            response: {
              status: 404,
              data: { statusCode: 404, code: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' },
            },
          });
        return Promise.resolve({ data: feedDto(params?.from_date === '2026-08-01' ? [taxi] : []) });
      });

      renderTransactions({ reveal: { spaceId: 1, transactionId: 'tx-gone', date: august } });
      await settle();
      await settle();

      expect(screen.getByText('This transaction is no longer here. Showing the whole period instead.')).toBeTruthy();
      expect(screen.getByText('Taxi')).toBeTruthy();

      fireEvent.press(screen.getByText('OK'));
      expect(screen.queryByText('This transaction is no longer here. Showing the whole period instead.')).toBeNull();
    });

    it('keeps the window around the rows on screen after one of them is deleted', async () => {
      let shown = rows;
      mockedRequest.mockImplementation(({ url, params, method }: RequestConfig & { method?: string }) => {
        if (method === 'DELETE') return Promise.resolve({ data: true });
        if (url !== FEED) return Promise.resolve({ data: null });
        if (params?.around_id === 's2')
          return Promise.reject({
            response: {
              status: 404,
              data: { statusCode: 404, code: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' },
            },
          });
        // A window below the newest record, as after scrolling down past dropped pages.
        return Promise.resolve({ data: feedDto(shown, { page_info: { next_cursor: null, previous_cursor: 'p0' } }) });
      });
      const store = renderTransactions(undefined);
      await settle();
      const list = screen.UNSAFE_getByType(SectionList);
      act(() =>
        list.props.onViewableItemsChanged({
          viewableItems: [
            { item: mapTransaction(rows[1]), isViewable: true },
            { item: mapTransaction(rows[2]), isViewable: true },
          ],
        }),
      );
      mockedRequest.mockClear();

      shown = [rows[0], rows[2]];
      await act(async () => {
        await store.dispatch(deleteTransaction({ spaceId: 1, transaction: mapTransaction(rows[1]) }));
      });
      await settle();
      await settle();

      expect(listRequests().length).toBeGreaterThan(0);
      expect(listRequests().every(({ params }) => params?.around_id !== undefined)).toBe(true);
      expect(listRequests().at(-1)?.params?.around_id).toBe('s3');
      expect(screen.queryByText('s2')).toBeNull();
      expect(screen.getByText('s3')).toBeTruthy();
    });

    it('leaves the list as it is when a record is opened and closed', async () => {
      mockedRequest.mockImplementation(({ url }: RequestConfig) =>
        Promise.resolve({ data: url === FEED ? feedDto(rows) : rows[1] }),
      );
      renderTransactions(undefined);
      await settle();
      const before = listRequests().length;

      fireEvent.press(screen.getByText('s2'));
      await settle();

      expect(listRequests()).toHaveLength(before);
      expect(screen.getByText('s1')).toBeTruthy();
    });
  });

  describe('search', () => {
    const coffee = transactionDto({
      id: 'tx-coffee',
      date: '2026-09-20',
      description: 'Coffee',
    });

    beforeEach(() => {
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        if (!params?.q) return Promise.resolve({ data: feedDto([coffee, taxi]) });
        return Promise.resolve({ data: feedDto(params.q === 'coffee' ? [coffee] : []) });
      });
    });

    const openSearch = async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Search transactions' }));
      await settle();
      return screen.getByPlaceholderText('Search description or category');
    };

    it('searches the period once typing pauses, hides +, and keeps the period controls', async () => {
      renderTransactions(undefined);
      await settle();
      expect(screen.UNSAFE_queryByType(Fab)).toBeTruthy();

      const field = await openSearch();
      expect(screen.UNSAFE_queryByType(Fab)).toBeNull();
      expect(screen.getByLabelText(/\. Change period$/)).toBeTruthy();

      fireEvent.changeText(field, '  coffee ');
      await act(async () => jest.advanceTimersByTimeAsync(299));
      expect(listRequests().some(({ params }) => params?.q)).toBe(false);

      await act(async () => jest.advanceTimersByTimeAsync(1));
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({
        q: 'coffee',
        from_date: '2026-09-01',
      });
      expect(screen.queryByText('Taxi')).toBeNull();
      expect(screen.getByText('Coffee')).toBeTruthy();
    });

    it("drops a search and the filters left on for Home's whole month", async () => {
      renderTransactions({
        focus: { spaceId: 1, month: august, transactionType: TransactionType.EXPENSE, assignment: 'space' },
      });
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      expect(listRequests().at(-1)?.params).toMatchObject({ q: 'coffee', assignment: 'space' });

      act(() => {
        navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB, {
          focus: { spaceId: 1, month: '2026-09-01' },
        });
      });
      await settle();

      const params = listRequests().at(-1)?.params;
      expect(params).toMatchObject({ from_date: '2026-09-01' });
      expect(params).not.toHaveProperty('q');
      expect(params).not.toHaveProperty('transaction_type');
      expect(params).not.toHaveProperty('assignment');
      expect(screen.getByRole('button', { name: 'Filters, none active' })).toBeTruthy();
      expect(screen.queryByText('Search results')).toBeNull();
    });

    it("sends at once on the keyboard's Search key, and says when nothing matches", async () => {
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();

      fireEvent.changeText(field, 'tea');
      fireEvent(field, 'submitEditing');
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ q: 'tea' });
      expect(screen.getByText('No matches for “tea”')).toBeTruthy();

      fireEvent.press(screen.getByText('Clear search'));
      await settle();
      expect(screen.getByText('Taxi')).toBeTruthy();
      expect(screen.UNSAFE_queryByType(Fab)).toBeNull();
    });

    it('starts each search sent at the top at once, never moving the list as search opens or text is typed', async () => {
      const scrollTo = jest.fn();
      const getScrollResponder = jest
        .spyOn(SectionList.prototype, 'getScrollResponder')
        .mockImplementation(() => ({ scrollTo }) as unknown as ReturnType<SectionList['getScrollResponder']>);
      renderTransactions(undefined);
      await settle();

      const field = await openSearch();
      fireEvent.changeText(field, 'coff');
      await act(async () => jest.advanceTimersByTimeAsync(299));
      expect(scrollTo).not.toHaveBeenCalled();

      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: false }]]);

      fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
      await settle();
      expect(scrollTo).toHaveBeenCalledTimes(2);
      getScrollResponder.mockRestore();
    });

    it('leaves search with Cancel: the plain history of the same period and + again', async () => {
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      fireEvent.press(screen.getByText('Cancel'));
      await settle();

      expect(listRequests().at(-1)?.params).not.toHaveProperty('q');
      expect(listRequests().at(-1)?.params).toMatchObject({ from_date: '2026-09-01' });
      expect(screen.getByText('Taxi')).toBeTruthy();
      expect(screen.UNSAFE_queryByType(Fab)).toBeTruthy();
    });

    it('shows Searching while a search is out, then its full count and server totals, never the old ones', async () => {
      let answer: (value: unknown) => void = () => {};
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        if (!params?.q) return Promise.resolve({ data: feedDto([coffee, taxi]) });
        return new Promise((resolve) => (answer = resolve));
      });
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();

      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      expect(screen.getByText('Searching…')).toBeTruthy();
      expect(screen.getAllByTestId('total-placeholder')).toHaveLength(2);
      expect(screen.queryByText('Taxi')).toBeNull();

      await act(async () =>
        answer({ data: feedDto([coffee], { summary: { count: 61, income: '0.00', expense: '1234.50' } }) }),
      );
      await settle();

      expect(screen.getByText('Search results')).toBeTruthy();
      expect(screen.getByText('61 matches')).toBeTruthy();
      expect(screen.getByText('1 234.50')).toBeTruthy();
      expect(screen.getByText('Coffee')).toBeTruthy();
    });

    it('keeps one field through a whole search, and one status row while a search is sent', async () => {
      let answer: (value: unknown) => void = () => {};
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        if (params?.q === 'coffee') return new Promise((resolve) => (answer = resolve));
        return Promise.resolve({ data: feedDto(params?.q ? [] : [coffee, taxi]) });
      });
      renderTransactions(undefined);
      await settle();
      expect(screen.queryByTestId('search-status')).toBeNull();

      const field = await openSearch();
      const isSameField = () => screen.getByPlaceholderText('Search description or category') === field;
      expect(screen.queryByTestId('search-status')).toBeNull();

      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      expect(screen.getByText('Searching…')).toBeTruthy();
      expect(isSameField()).toBe(true);
      const statusRow = screen.getByTestId('search-status');

      await act(async () => answer({ data: feedDto([coffee]) }));
      await settle();
      expect(screen.getByText('1 match')).toBeTruthy();
      expect(isSameField()).toBe(true);
      expect(screen.getByTestId('search-status')).toBe(statusRow);

      fireEvent.changeText(field, 'tea');
      fireEvent(field, 'submitEditing');
      await settle();
      expect(screen.getByText('No matches for “tea”')).toBeTruthy();
      expect(isSameField()).toBe(true);

      fireEvent.changeText(field, 'a'.repeat(256));
      await settle();
      expect(screen.getByText('Search is limited to 255 characters')).toBeTruthy();
      expect(isSameField()).toBe(true);

      fireEvent.press(screen.getByLabelText('Clear search'));
      await settle();
      expect(screen.queryByTestId('search-status')).toBeNull();
      expect(isSameField()).toBe(true);

      fireEvent.press(screen.getByText('Cancel'));
      await settle();
      expect(screen.queryByTestId('search-status')).toBeNull();
    });

    it('keeps the text and says the totals are unknown when a search fails, and Retry asks again', async () => {
      let fail = true;
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        if (params?.q && fail)
          return Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'boom' } } });
        return Promise.resolve({ data: feedDto(params?.q ? [coffee] : [coffee, taxi]) });
      });
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      expect(screen.getByText('Couldn’t search. Check your connection — your query is kept.')).toBeTruthy();
      expect(screen.getByText('Search results')).toBeTruthy();
      expect(screen.getAllByText('—')).toHaveLength(3);
      expect(screen.getByPlaceholderText('Search description or category').props.value).toBe('coffee');

      fail = false;
      fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
      await settle();

      expect(listRequests().filter(({ params }) => params?.q === 'coffee')).toHaveLength(2);
      expect(screen.getByText('1 match')).toBeTruthy();
    });

    it('sends only what was typed last when typing fast', async () => {
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();

      for (const text of ['c', 'co', 'cof', 'coff', 'coffee']) {
        fireEvent.changeText(field, text);
        await act(async () => jest.advanceTimersByTimeAsync(100));
      }
      await act(async () => jest.advanceTimersByTimeAsync(300));

      expect(
        listRequests()
          .filter(({ params }) => params?.q)
          .map(({ params }) => params?.q),
      ).toEqual(['coffee']);
    });

    it.each([
      ['Cancel', 'Cancel'],
      ['clearing', 'Clear'],
    ])('drops a search still out after %s and shows the plain history', async (_name, control) => {
      let answer: (value: unknown) => void = () => {};
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        if (params?.q) return new Promise((resolve) => (answer = resolve));
        return Promise.resolve({ data: feedDto([coffee, taxi]) });
      });
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      fireEvent.press(control === 'Cancel' ? screen.getByText('Cancel') : screen.getByLabelText('Clear search'));
      await settle();
      await act(async () =>
        answer({ data: feedDto([coffee], { summary: { count: 1, income: '0.00', expense: '9.99' } }) }),
      );
      await settle();

      expect(screen.getByText('Taxi')).toBeTruthy();
      expect(screen.queryByText('Search results')).toBeNull();
      expect(screen.queryByText('9.99')).toBeNull();
    });

    describe('over 255 characters', () => {
      const searches = () => listRequests().flatMap(({ params }) => (params?.q ? [String(params.q)] : []));
      const LIMIT_ERROR = 'Search is limited to 255 characters';

      it.each([
        ['letters', 'a'],
        ['emoji', '😀'],
      ])('sends 255 %s, but never 256, whether typed or sent with Search', async (_name, char) => {
        renderTransactions(undefined);
        await settle();
        const field = await openSearch();

        fireEvent.changeText(field, ` ${char.repeat(256)} `);
        await act(async () => jest.advanceTimersByTimeAsync(300));
        fireEvent(field, 'submitEditing');
        await settle();

        expect(searches()).toEqual([]);
        expect(screen.getByText(LIMIT_ERROR)).toBeTruthy();
        expect(screen.queryByText('Search results')).toBeNull();

        fireEvent.changeText(field, ` ${char.repeat(255)} `);
        await act(async () => jest.advanceTimersByTimeAsync(300));
        await settle();

        expect(searches()).toEqual([char.repeat(255)]);
        expect(screen.queryByText(LIMIT_ERROR)).toBeNull();
      });

      it('keeps the last results when a pasted text is too long, and drops the error on Cancel', async () => {
        renderTransactions(undefined);
        await settle();
        const field = await openSearch();
        fireEvent.changeText(field, 'coffee');
        fireEvent(field, 'submitEditing');
        await settle();

        fireEvent.changeText(field, `coffee ${'x'.repeat(1000)}`);
        fireEvent(field, 'submitEditing');
        await act(async () => jest.advanceTimersByTimeAsync(300));

        expect(searches()).toEqual(['coffee']);
        expect(screen.getByText(LIMIT_ERROR)).toBeTruthy();
        expect(screen.getByText('Coffee')).toBeTruthy();
        expect(screen.queryByText('Couldn’t search. Check your connection — your query is kept.')).toBeNull();

        fireEvent.press(screen.getByText('Cancel'));
        await settle();
        expect(screen.queryByText(LIMIT_ERROR)).toBeNull();
      });
    });

    it('treats a search of only spaces as none', async () => {
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();

      fireEvent.changeText(field, '   ');
      fireEvent(field, 'submitEditing');
      await act(async () => jest.advanceTimersByTimeAsync(400));

      expect(listRequests().some(({ params }) => params?.q !== undefined)).toBe(false);
      expect(screen.queryByText('Search results')).toBeNull();
      expect(screen.getByText('Taxi')).toBeTruthy();
    });

    it('keeps the text across a period change and searches the new period', async () => {
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      await pickPeriod('Year');
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ q: 'coffee', from_date: '2026-01-01' });
      expect(screen.getByPlaceholderText('Search description or category').props.value).toBe('coffee');
    });

    it('brings the plain history back to where it was on Cancel, if the period is the same', async () => {
      const scrollToLocation = jest.spyOn(SectionList.prototype, 'scrollToLocation').mockImplementation(() => {});
      renderTransactions(undefined);
      await settle();
      act(() =>
        screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
          viewableItems: [{ item: mapTransaction(taxi), isViewable: true }],
        }),
      );

      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      fireEvent.press(screen.getByText('Cancel'));
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ around_id: 'tx-aug' });
      expect(listRequests().at(-1)?.params).not.toHaveProperty('q');
      expect(scrollToLocation).toHaveBeenLastCalledWith(expect.objectContaining({ viewPosition: 0 }));
      expect(screen.queryByText('This transaction is no longer here. Showing the whole period instead.')).toBeNull();
      scrollToLocation.mockRestore();
    });

    it('lands on the very row, never the one above it, on Cancel and when a record is shown', async () => {
      const sameDay = (id: string, _order: number) => transactionDto({ id, date: '2026-09-20', description: id });
      const [latte, tea] = [sameDay('tx-latte', 8), sameDay('tx-tea', 7)];
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        return Promise.resolve({ data: feedDto(params?.q ? [coffee] : [coffee, latte, tea]) });
      });
      const { landings, restore } = spyLandings();
      renderTransactions(undefined);
      await settle();
      act(() =>
        screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
          viewableItems: [latte, tea].map((row) => ({ item: mapTransaction(row), isViewable: true })),
        }),
      );

      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      fireEvent.press(screen.getByText('Cancel'));
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ around_id: 'tx-latte' });
      expect(landings.at(-1)).toEqual({ id: 'tx-latte', viewPosition: 0 });

      act(() =>
        navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB, {
          reveal: { spaceId: 1, transactionId: 'tx-tea', date: tea.date },
        }),
      );
      await settle();

      expect(landings.at(-1)).toEqual({ id: 'tx-tea', viewPosition: 0.4 });
      restore();
    });

    it('returns on Cancel to the first row the glass header leaves in sight, below the header', async () => {
      const sameDay = (id: string) => transactionDto({ id, date: '2026-09-20', description: id });
      const [latte, tea] = [sameDay('tx-latte'), sameDay('tx-tea')];
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        return Promise.resolve({ data: feedDto(params?.q ? [coffee] : [coffee, latte, tea]) });
      });
      const scrollToLocation = jest.spyOn(SectionList.prototype, 'scrollToLocation').mockImplementation(() => {});
      renderTransactions(undefined);
      await settle();
      const list = screen.UNSAFE_getByType(SectionList);
      const contentTop: number = list.props.scrollIndicatorInsets.top;
      act(() => list.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 667 } } }));
      for (const [id, y] of [
        ['tx-latte', 300],
        ['tx-tea', 370],
      ] as const) {
        const cell = screen
          .UNSAFE_getAllByType(MeasuredCell)
          .find(({ props }) => (props.item as { id?: string }).id === id)!;
        fireEvent(cell.children[0] as ReactTestInstance, 'layout', {
          nativeEvent: { layout: { x: 0, y, width: 375, height: 70 } },
        });
      }
      // Latte shows only its last 20 pt below the header; React Native still counts it as viewable.
      act(() => list.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 300 - contentTop + 50 } } }));
      act(() =>
        list.props.onViewableItemsChanged({
          viewableItems: [latte, tea].map((row) => ({ item: mapTransaction(row), isViewable: true })),
        }),
      );

      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      fireEvent.press(screen.getByText('Cancel'));
      await settle();

      expect(listRequests().at(-1)?.params).toMatchObject({ around_id: 'tx-tea' });
      expect(scrollToLocation).toHaveBeenLastCalledWith(
        expect.objectContaining({
          viewPosition: 0,
          viewOffset: screen.UNSAFE_getByType(SectionList).props.scrollIndicatorInsets.top,
        }),
      );

      // The list's aim may rest on where rows sat before the search: the row is landed on as it now reports.
      const scrollTo = jest.fn();
      const getScrollResponder = jest
        .spyOn(SectionList.prototype, 'getScrollResponder')
        .mockImplementation(() => ({ scrollTo }) as unknown as ReturnType<SectionList['getScrollResponder']>);
      const teaCell = screen
        .UNSAFE_getAllByType(MeasuredCell)
        .find(({ props }) => (props.item as { id?: string }).id === 'tx-tea')!;
      fireEvent(teaCell.children[0] as ReactTestInstance, 'layout', {
        nativeEvent: { layout: { x: 0, y: 900, width: 375, height: 70 } },
      });
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith({ y: 900 - contentTop, animated: false });
      getScrollResponder.mockRestore();
      scrollToLocation.mockRestore();
    });

    it('brings the history back once, never again after another record is shown and fades', async () => {
      const scrollToLocation = jest.spyOn(SectionList.prototype, 'scrollToLocation').mockImplementation(() => {});
      renderTransactions(undefined);
      await settle();
      act(() =>
        screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
          viewableItems: [{ item: mapTransaction(taxi), isViewable: true }],
        }),
      );
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      fireEvent.press(screen.getByText('Cancel'));
      await settle();
      expect(scrollToLocation).toHaveBeenLastCalledWith(expect.objectContaining({ viewPosition: 0 }));

      act(() =>
        navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB, {
          reveal: { spaceId: 1, transactionId: 'tx-coffee', date: coffee.date },
        }),
      );
      await settle();
      expect(scrollToLocation).toHaveBeenLastCalledWith(expect.objectContaining({ viewPosition: 0.4 }));
      const callsWhileLit = scrollToLocation.mock.calls.length;

      act(() =>
        screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
          viewableItems: [{ item: mapTransaction(coffee), isViewable: true }],
        }),
      );
      await act(async () => jest.advanceTimersByTimeAsync(3000));

      expect(scrollToLocation).toHaveBeenCalledTimes(callsWhileLit);
      scrollToLocation.mockRestore();
    });

    it.each(['period', 'space'])('forgets a return still on its way once the %s changes', async (change) => {
      const scrollToLocation = jest.spyOn(SectionList.prototype, 'scrollToLocation').mockImplementation(() => {});
      let releaseAround: () => void = () => {};
      mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
        if (url !== FEED) return Promise.resolve({ data: null });
        const data = feedDto(params?.q === 'coffee' ? [coffee] : [coffee, taxi]);
        if (params?.around_id) return new Promise((resolve) => (releaseAround = () => resolve({ data })));
        return Promise.resolve({ data });
      });
      const store = renderTransactions(undefined);
      await settle();
      act(() =>
        screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
          viewableItems: [{ item: mapTransaction(taxi), isViewable: true }],
        }),
      );
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      fireEvent.press(screen.getByText('Cancel'));
      await settle();

      if (change === 'period') await pickPeriod('Year');
      if (change === 'space') act(() => void store.dispatch(activateSpace(2)));
      await settle();
      await act(async () => releaseAround());
      await settle();

      expect(scrollToLocation).not.toHaveBeenCalledWith(expect.objectContaining({ viewPosition: 0 }));
      scrollToLocation.mockRestore();
    });

    it('opens a changed period at its newest record on Cancel', async () => {
      renderTransactions(undefined);
      await settle();
      act(() =>
        screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
          viewableItems: [{ item: mapTransaction(taxi), isViewable: true }],
        }),
      );
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();
      await pickPeriod('Year');
      await settle();

      fireEvent.press(screen.getByText('Cancel'));
      await settle();

      expect(listRequests().at(-1)?.params).not.toHaveProperty('around_id');
      expect(listRequests().at(-1)?.params).toMatchObject({ from_date: '2026-01-01' });
    });

    it('closes search when another space is selected', async () => {
      const store = renderTransactions(undefined);
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      act(() => {
        store.dispatch(activateSpace(2));
      });
      await settle();

      expect(screen.queryByText('Cancel', { includeHiddenElements: false })).toBeNull();
      expect(screen.UNSAFE_queryByType(Fab)).toBeTruthy();
      expect(mockedRequest.mock.calls.at(-1)?.[0].params).not.toHaveProperty('q');
    });

    it('leaves search when a record is shown from elsewhere', async () => {
      renderTransactions(undefined);
      await settle();
      const field = await openSearch();
      fireEvent.changeText(field, 'coffee');
      fireEvent(field, 'submitEditing');
      await settle();

      act(() =>
        navigationRef.navigate(ScreenNames.TRANSACTIONS_TAB, {
          reveal: { spaceId: 1, transactionId: 'tx-aug', date: august },
        }),
      );
      await settle();

      expect(listRequests().at(-1)?.params).not.toHaveProperty('q');
      expect(listRequests().at(-1)?.params).toMatchObject({ around_id: 'tx-aug' });
      expect(screen.UNSAFE_queryByType(Fab)).toBeTruthy();
    });
  });

  it('keeps the server totals while older pages load, never adding up the rows', async () => {
    const day = (id: string, date: number) =>
      transactionDto({ id, amount: '1.00', date: `2026-09-${String(date).padStart(2, '0')}`, description: id });
    const summary = { count: 900, income: '98765432109876543.21', expense: '50000.00' };
    mockedRequest.mockImplementation(({ url, params }: RequestConfig) => {
      if (url !== FEED) return Promise.resolve({ data: null });
      return Promise.resolve({
        data: params?.cursor
          ? feedDto([day('b', 10)], { summary })
          : feedDto([day('a', 20)], { summary, page_info: { next_cursor: 'c1', previous_cursor: null } }),
      });
    });
    renderTransactions(undefined);
    await settle();
    expect(screen.getByText('98 765 432 109 876 543.21')).toBeTruthy();

    act(() => screen.UNSAFE_getByType(SectionList).props.onEndReached());
    await settle();

    expect(screen.getByText('b')).toBeTruthy();
    expect(screen.getByText('98 765 432 109 876 543.21')).toBeTruthy();
    expect(screen.getByText('50 000.00')).toBeTruthy();
  });

  it('keeps the window around the rows on screen after an edit deep in the history', async () => {
    const deep = (n: number) =>
      transactionDto({ id: `d${n}`, date: `2026-09-${String(28 - n).padStart(2, '0')}`, description: `d${n}` });
    mockedRequest.mockImplementation(({ url, params, method }: RequestConfig & { method?: string }) => {
      if (method === 'PATCH') return Promise.resolve({ data: { transaction: deep(5) } });
      if (url !== FEED) return Promise.resolve({ data: null });
      if (params?.around_id) return Promise.resolve({ data: feedDto([deep(4), deep(5), deep(6)]) });
      const n = params?.cursor ? Number(String(params.cursor).slice(1)) : 0;
      return Promise.resolve({
        data: feedDto([deep(n)], { page_info: { next_cursor: `c${n + 1}`, previous_cursor: n ? `c${n - 1}` : null } }),
      });
    });
    const store = renderTransactions(undefined);
    await settle();
    for (let page = 1; page <= 5; page += 1) {
      act(() => screen.UNSAFE_getByType(SectionList).props.onEndReached());
      await settle();
    }
    act(() =>
      screen.UNSAFE_getByType(SectionList).props.onViewableItemsChanged({
        viewableItems: [{ item: mapTransaction(deep(5)), isViewable: true }],
      }),
    );
    mockedRequest.mockClear();

    await act(async () => {
      await store.dispatch(
        transactionApi.endpoints.updateTransaction.initiate({
          spaceId: 1,
          transactionId: 'd5',
          version: 1,
          idempotencyKey: 'key-1',
          data: { description: 'edited' },
        }),
      );
    });
    await settle();

    expect(listRequests().map(({ params }) => params?.around_id ?? params?.cursor ?? 'first')).toEqual(['d5']);
  });
});
