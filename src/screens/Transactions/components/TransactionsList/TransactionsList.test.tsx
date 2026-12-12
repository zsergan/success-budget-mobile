import type { ComponentProps } from 'react';
import { Provider } from 'react-redux';
import { RefreshControl, SectionList, StyleSheet, View, VirtualizedList } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { mapTransaction } from '@api/models';
import { renderedContrast, renderWithTheme } from '@components/ThemeProvider/themeTestUtils';
import { createAppStore } from '@redux/Store';
import { transactionDto } from '@redux/state/transaction/fixtures';
import TransactionCard from '@components/TransactionCard/TransactionCard';
import { colorThemes } from '@shared/theme';
import { AA_NORMAL } from '@shared/utils/contrast';
import TransactionsList, { rowsFromFirstChange } from './TransactionsList';
import { MeasuredCell } from './useListGeometry';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-secure-store');

const row = (id: string) => mapTransaction(transactionDto({ id, description: id }));
const groups = [
  { key: '2026-01-05', name: 'Mon', detail: 'Jan 5', total: '-30.00', items: ['a', 'b', 'c'].map(row) },
  { key: '2026-01-04', name: 'Sun', detail: 'Jan 4', total: '-20.00', items: ['d', 'e'].map(row) },
];

const renderList = (props: {
  groups?: ComponentProps<typeof TransactionsList>['groups'];
  currencyCode?: string;
  selectionKey?: string;
  restoreId?: string | null;
  onRestored?: () => void;
  highlightId?: string | null;
  onHighlightSeen?: () => void;
  onVisibleRowsChange?: (ids: string[]) => void;
  contentTop?: number;
  refresh?: () => void;
  older?: ComponentProps<typeof TransactionsList>['older'];
}) => {
  const element = (next: typeof props) => (
    <Provider store={createAppStore()}>
      <TransactionsList
        groups={groups}
        selectionKey="month"
        header={<View />}
        placeholder={<View />}
        onPressTransaction={jest.fn()}
        onDeleteTransaction={jest.fn()}
        {...next}
      />
    </Provider>
  );
  const view = render(element(props));

  return { rerender: (next: typeof props) => view.rerender(element(next)) };
};

describe('TransactionsList day blocks', () => {
  it('heads each day with its name, its date and its net, never with a plus', () => {
    renderList({
      currencyCode: 'USD',
      groups: [
        { key: '2026-01-05', name: 'Today', detail: 'Mon, Jan 5', total: '-30.00', items: [row('a')] },
        { key: '2026-01-04', name: 'Sun', detail: 'Jan 4', total: '15.50', items: [row('b')] },
        { key: '2026-01-03', name: 'Sat', detail: 'Jan 3', total: null, items: [row('c')] },
      ],
    });

    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.getByText('Mon, Jan 5')).toBeTruthy();
    expect(screen.getByText('−$30.00')).toBeTruthy();
    expect(screen.getByText('$15.50')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('$15.50').props.style).color).toBe(colorThemes.light.colors.text);
    expect(screen.getByText('Sat')).toBeTruthy();
    expect(screen.getAllByRole('header')).toHaveLength(3);
  });

  it('draws a day’s rows as one card: the first opens it, the last closes it', () => {
    renderList({
      groups: [groups[0], { key: '2026-01-03', name: 'Sat', detail: 'Jan 3', total: '-1.00', items: [row('f')] }],
    });

    expect(screen.UNSAFE_getAllByType(TransactionCard).map(({ props }) => [props.transaction.id, props.edges])).toEqual(
      [
        ['a', { top: true, bottom: false }],
        ['b', { top: false, bottom: false }],
        ['c', { top: false, bottom: true }],
        ['f', { top: true, bottom: true }],
      ],
    );
  });
});

describe('rowsFromFirstChange', () => {
  const older = { key: '2026-01-03', name: 'Sat', detail: 'Jan 3', total: '-1.00', items: [row('f')] };

  it('leaves the rows above a page loaded below where they were measured', () => {
    expect(rowsFromFirstChange(groups, [...groups, older])).toEqual(['f']);
  });

  it('takes every row after a change above as moved', () => {
    expect(rowsFromFirstChange(groups, [older, ...groups])).toEqual(['f', 'a', 'b', 'c', 'd', 'e']);
    expect(rowsFromFirstChange(groups, [{ ...groups[0], items: [row('a'), row('c')] }, groups[1]])).toEqual([
      'c',
      'd',
      'e',
    ]);
  });

  it('finds nothing moved in the same rows', () => {
    expect(
      rowsFromFirstChange(
        groups,
        groups.map((group) => ({ ...group })),
      ),
    ).toEqual([]);
  });
});

describe('TransactionsList restore', () => {
  // Where each scroll lands, read through SectionList's own index arithmetic: a row's id, or a day's header.
  let landings: { id: string; viewPosition?: number; viewOffset?: number }[];
  let scrollToIndex: jest.SpyInstance;

  beforeEach(() => {
    landings = [];
    scrollToIndex = jest.spyOn(VirtualizedList.prototype, 'scrollToIndex').mockImplementation(function (
      this: VirtualizedList<unknown>,
      { index, viewPosition, viewOffset },
    ) {
      const item = this.props.getItem?.(this.props.data, index) as { id?: string } | undefined;
      landings.push({ id: item?.id ?? 'header', viewPosition, viewOffset });
    });
  });
  afterEach(() => scrollToIndex.mockRestore());

  it.each(['a', 'b', 'd', 'e'])('aims at row %s itself, and says it is in place only once it is measured', (id) => {
    const onRestored = jest.fn();

    renderList({ restoreId: id, onRestored });

    expect(landings).toEqual([{ id, viewPosition: 0, viewOffset: 0 }]);
    expect(onRestored).not.toHaveBeenCalled();
  });

  it('never goes back to a restored row when a lit row comes and goes', () => {
    const onRestored = jest.fn();
    const { rerender } = renderList({ restoreId: 'b', onRestored });

    rerender({ restoreId: null, highlightId: 'd', onRestored });
    rerender({ restoreId: null, highlightId: null, onRestored });

    expect(landings).toEqual([
      { id: 'b', viewPosition: 0, viewOffset: 0 },
      { id: 'd', viewPosition: 0.4, viewOffset: 0 },
    ]);
  });
});

describe('TransactionsList selection', () => {
  const scrollTo = jest.fn();
  let getScrollResponder: jest.SpyInstance;

  beforeEach(() => {
    scrollTo.mockClear();
    getScrollResponder = jest
      .spyOn(SectionList.prototype, 'getScrollResponder')
      .mockImplementation(() => ({ scrollTo }) as unknown as ReturnType<SectionList['getScrollResponder']>);
  });
  afterEach(() => getScrollResponder.mockRestore());

  it('starts a new selection at the top at once, and leaves the same one where it is', () => {
    const { rerender } = renderList({ selectionKey: 'month' });
    rerender({ selectionKey: 'month' });
    expect(scrollTo).not.toHaveBeenCalled();

    rerender({ selectionKey: 'month|coffee' });
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });

    rerender({ selectionKey: 'month|coffee' });
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});

describe('TransactionsList under a glass header', () => {
  it('starts its content, and the refresh spinner, below the header it scrolls under', () => {
    renderList({ contentTop: 166, refresh: jest.fn() });
    const list = screen.UNSAFE_getByType(SectionList);
    const clearance = screen
      .UNSAFE_getAllByType(View)
      .filter((view) => StyleSheet.flatten(view.props.style)?.height === 166);

    expect(clearance).toHaveLength(1);
    expect(screen.UNSAFE_getByType(RefreshControl).props.progressViewOffset).toBe(166);
    expect(list.props.scrollIndicatorInsets).toEqual({ top: 166 });
  });
});

describe('TransactionsList rows under a glass header', () => {
  const VIEWPORT = 667;
  const ROW = 70;
  const scrollTo = jest.fn();
  let getScrollResponder: jest.SpyInstance;
  let scrollToIndex: jest.SpyInstance;

  const list = () => screen.UNSAFE_getByType(SectionList);
  const layoutList = () =>
    act(() => list().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 375, height: VIEWPORT } } }));
  // Where a row's cell sits in the list's content, as React Native reports it.
  const layoutRow = (id: string, y: number, height = ROW) => {
    const cell = screen
      .UNSAFE_getAllByType(MeasuredCell)
      .find(({ props }) => (props.item as { id?: string }).id === id)!;
    fireEvent(cell.children[0] as ReactTestInstance, 'layout', {
      nativeEvent: { layout: { x: 0, y, width: 375, height } },
    });
  };
  const scrollList = (y: number) => act(() => list().props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } }));
  // The rows React Native counts as viewable over the list's whole height.
  const reportViewable = (ids: string[]) =>
    act(() =>
      list().props.onViewableItemsChanged({ viewableItems: ids.map((id) => ({ item: row(id), isViewable: true })) }),
    );
  const measure = (rows: Record<string, number>, heights: Record<string, number> = {}) => {
    layoutList();
    Object.entries(rows).forEach(([id, y]) => layoutRow(id, y, heights[id]));
  };

  beforeEach(() => {
    scrollTo.mockClear();
    getScrollResponder = jest
      .spyOn(SectionList.prototype, 'getScrollResponder')
      .mockImplementation(() => ({ scrollTo }) as unknown as ReturnType<SectionList['getScrollResponder']>);
    scrollToIndex = jest.spyOn(VirtualizedList.prototype, 'scrollToIndex').mockImplementation(() => {});
  });
  afterEach(() => {
    getScrollResponder.mockRestore();
    scrollToIndex.mockRestore();
  });

  it('counts a row as on screen only where the header leaves it in sight', () => {
    const onVisibleRowsChange = jest.fn();
    renderList({ contentTop: 166, onVisibleRowsChange });
    measure({ a: 200, b: 270, c: 340 });

    reportViewable(['a', 'b', 'c']);
    expect(onVisibleRowsChange).toHaveBeenLastCalledWith(['a', 'b', 'c']);

    // a is all under the header, b shows 24 of its 70 pt: neither is on screen, though both are in the viewport.
    scrollList(150);
    expect(onVisibleRowsChange).toHaveBeenLastCalledWith(['c']);

    scrollList(0);
    expect(onVisibleRowsChange).toHaveBeenLastCalledWith(['a', 'b', 'c']);
  });

  it('takes the top row of a day’s card as first on screen once its header is under the glass', () => {
    const onVisibleRowsChange = jest.fn();
    renderList({ contentTop: 166, onVisibleRowsChange });
    // d opens the second day's card under its header, which ends at 296.
    measure({ c: 230, d: 296, e: 366 });
    reportViewable(['c', 'd', 'e']);

    scrollList(130);
    expect(onVisibleRowsChange).toHaveBeenLastCalledWith(['d', 'e']);
  });

  it('passes on rows only, never a day’s header the list also counts as viewable', () => {
    const onVisibleRowsChange = jest.fn();
    renderList({ contentTop: 166, onVisibleRowsChange });

    act(() =>
      list().props.onViewableItemsChanged({
        viewableItems: [
          { item: { key: '2026-01-04', data: [] }, isViewable: true },
          { item: row('d'), isViewable: true },
        ],
      }),
    );

    expect(onVisibleRowsChange).toHaveBeenLastCalledWith(['d']);
  });

  it('takes a lit row as seen only once it comes out from under the header', () => {
    const onHighlightSeen = jest.fn();
    const { rerender } = renderList({ contentTop: 166 });
    measure({ a: 200, b: 270, c: 340 });
    scrollList(150);
    reportViewable(['a', 'b', 'c']);

    rerender({ contentTop: 166, highlightId: 'b', onHighlightSeen });
    expect(onHighlightSeen).not.toHaveBeenCalled();

    scrollList(0);
    expect(onHighlightSeen).toHaveBeenCalled();
  });

  it('brings a restored row to the top of the space under the header', () => {
    const onRestored = jest.fn();
    const { rerender } = renderList({ contentTop: 166 });
    measure({ a: 200, b: 270, c: 340 });

    rerender({ contentTop: 166, restoreId: 'b', onRestored });

    expect(scrollTo).toHaveBeenLastCalledWith({ y: 270 - 166, animated: false });
    expect(onRestored).toHaveBeenCalledTimes(1);
  });

  it('lights a row up in the space under a wrapped header, clear of it', () => {
    const { rerender } = renderList({ contentTop: 198 });
    measure({ d: 900 }, { d: 280 });

    rerender({ contentTop: 198, highlightId: 'd' });

    // 40% down the 469 pt under the header, less the row: its top at 273.6 pt, below the header's 198.
    const [[{ y }]] = scrollTo.mock.calls;
    expect(y).toBeCloseTo(900 - 273.6);
    expect(900 - y).toBeGreaterThanOrEqual(198);
    expect(900 - y + 280).toBeLessThanOrEqual(VIEWPORT);
  });

  it('starts a row taller than the space under the header right below it', () => {
    const { rerender } = renderList({ contentTop: 198 });
    measure({ d: 900 }, { d: 500 });

    rerender({ contentTop: 198, highlightId: 'd' });

    expect(scrollTo).toHaveBeenLastCalledWith({ y: 900 - 198, animated: true });
  });

  it('never scrolls above the top of the list to light up a row near it', () => {
    const { rerender } = renderList({ contentTop: 166 });
    measure({ a: 200 });

    rerender({ contentTop: 166, highlightId: 'a' });

    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });
  });

  it('lands on a row measured late under the header as it is then, and stays put after', () => {
    const onRestored = jest.fn();
    scrollToIndex.mockImplementationOnce(function (this: VirtualizedList<unknown>) {
      this.props.onScrollToIndexFailed?.({ index: 8, highestMeasuredFrameIndex: 0, averageItemLength: ROW });
    });
    const { rerender } = renderList({ contentTop: 166 });
    layoutList();

    rerender({ contentTop: 166, restoreId: 'e', onRestored });
    expect(scrollTo).toHaveBeenLastCalledWith({ y: ROW * 8, animated: false });
    expect(onRestored).not.toHaveBeenCalled();

    // The header grows (search error text) before the row renders.
    rerender({ contentTop: 200, restoreId: 'e', onRestored });
    layoutRow('e', 1000);

    expect(scrollTo).toHaveBeenLastCalledWith({ y: 1000 - 200, animated: false });
    expect(onRestored).toHaveBeenCalledTimes(1);

    const calls = scrollTo.mock.calls.length;
    rerender({ contentTop: 166, restoreId: null, onRestored });
    expect(scrollTo).toHaveBeenCalledTimes(calls);
  });

  describe('back from search results', () => {
    const plain = groups;
    const results = [{ key: '2026-01-02', name: 'Fri', detail: 'Jan 2', total: '-5.00', items: [row('x')] }];

    it('lands on a row it could only aim at once the row reports where it now sits, and says so once', () => {
      const onRestored = jest.fn();
      const { rerender } = renderList({ contentTop: 166 });
      measure({ a: 200, b: 270, c: 340, d: 466, e: 536 });
      rerender({ contentTop: 166, groups: results });

      // The list's own estimate succeeds, from cells measured before the search: no index failure to wait on.
      rerender({ contentTop: 166, groups: plain, restoreId: 'd', onRestored });
      expect(scrollToIndex).toHaveBeenCalledTimes(1);
      expect(scrollTo).not.toHaveBeenCalled();
      expect(onRestored).not.toHaveBeenCalled();

      layoutRow('d', 1300);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 1300 - 166, animated: false });
      expect(onRestored).toHaveBeenCalledTimes(1);

      // Later layout or data changes leave the list where the user takes it.
      layoutRow('d', 1400);
      rerender({ contentTop: 166, groups: [...plain], restoreId: 'd', onRestored });
      layoutRow('d', 1500);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('never lands on where a row kept on screen sat among the results', () => {
      const onRestored = jest.fn();
      const kept = [{ ...results[0], items: [row('x'), row('d')] }];
      const { rerender } = renderList({ contentTop: 166, groups: kept });
      measure({ x: 200, d: 270 });

      rerender({ contentTop: 166, groups: plain, restoreId: 'd', onRestored });
      expect(scrollTo).not.toHaveBeenCalled();
      expect(onRestored).not.toHaveBeenCalled();

      layoutRow('d', 466);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 466 - 166, animated: false });
      expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('lands on a row that reported before the list knew its height once it does', () => {
      const onRestored = jest.fn();
      const { rerender } = renderList({ contentTop: 166, groups: results });

      rerender({ contentTop: 166, groups: plain, restoreId: 'd', onRestored });
      layoutRow('d', 466);
      expect(scrollTo).not.toHaveBeenCalled();

      layoutList();
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 466 - 166, animated: false });
      expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('keeps landing a row the list ends too soon for while rows load below, and says so once it is there', () => {
      const onRestored = jest.fn();
      const older = { hasMore: true, isLoading: true, hasError: false, onReached: jest.fn() };
      const { rerender } = renderList({ contentTop: 166, older });
      layoutList();
      rerender({ contentTop: 166, older, groups: results });
      rerender({ contentTop: 166, older, groups: plain, restoreId: 'e', onRestored });
      act(() => list().props.onContentSizeChange(375, 900));

      // e's top belongs 370 pt down, but the content so far ends 233 pt down.
      layoutRow('e', 536);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 900 - VIEWPORT, animated: false });
      expect(onRestored).not.toHaveBeenCalled();

      act(() => list().props.onContentSizeChange(375, 1500));
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 536 - 166, animated: false });
      expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('says a row near the end of the whole history is in place where the list ends', () => {
      const onRestored = jest.fn();
      const older = { hasMore: false, isLoading: false, hasError: false, onReached: jest.fn() };
      const { rerender } = renderList({ contentTop: 166, older });
      layoutList();
      rerender({ contentTop: 166, older, groups: results });
      rerender({ contentTop: 166, older, groups: plain, restoreId: 'e', onRestored });
      act(() => list().props.onContentSizeChange(375, 900));

      layoutRow('e', 536);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 900 - VIEWPORT, animated: false });
      expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('lands a lit row measured above a page loaded since at once', () => {
      const { rerender } = renderList({ contentTop: 166 });
      measure({ a: 200, b: 270, c: 340, d: 466, e: 536 });
      const older = { key: '2026-01-03', name: 'Sat', detail: 'Jan 3', total: '-1.00', items: [row('f')] };

      rerender({ contentTop: 166, groups: [...plain, older] });
      rerender({ contentTop: 166, groups: [...plain, older], highlightId: 'd' });

      expect(scrollToIndex).not.toHaveBeenCalled();
      expect(scrollTo).toHaveBeenCalledTimes(1);
    });

    it('drops a landing still due once the restore is dropped, and never moves the list later', () => {
      const onRestored = jest.fn();
      const { rerender } = renderList({ contentTop: 166 });
      layoutList();
      rerender({ contentTop: 166, groups: results });
      rerender({ contentTop: 166, groups: plain, restoreId: 'd', onRestored });

      // Another space or period: the screen drops the restore before the row reports.
      rerender({ contentTop: 166, groups: plain, selectionKey: 'year', restoreId: null, onRestored });
      scrollTo.mockClear();
      layoutRow('d', 466);

      expect(scrollTo).not.toHaveBeenCalled();
      expect(onRestored).not.toHaveBeenCalled();
    });

    it('stops chasing the row once the user drags the list, and says the restore is over', () => {
      const onRestored = jest.fn();
      const { rerender } = renderList({ contentTop: 166 });
      layoutList();
      rerender({ contentTop: 166, groups: results });
      rerender({ contentTop: 166, groups: plain, restoreId: 'd', onRestored });

      act(() => list().props.onScrollBeginDrag());
      expect(onRestored).toHaveBeenCalledTimes(1);

      layoutRow('d', 466);
      expect(scrollTo).not.toHaveBeenCalled();
      expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('lands a lit row that took its place exactly, not the restore it replaced', () => {
      const onRestored = jest.fn();
      const { rerender } = renderList({ contentTop: 166 });
      layoutList();
      rerender({ contentTop: 166, groups: results });
      rerender({ contentTop: 166, groups: plain, restoreId: 'd', onRestored });

      rerender({ contentTop: 166, groups: plain, restoreId: null, highlightId: 'e', onRestored });
      layoutRow('d', 466);
      expect(scrollTo).not.toHaveBeenCalled();

      layoutRow('e', 536);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo.mock.calls[0][0].y).toBeCloseTo(536 - (166 + 0.4 * (VIEWPORT - 166 - ROW)));
      expect(onRestored).not.toHaveBeenCalled();
    });
  });

  it('keeps the plain list as it was without a header', () => {
    const onVisibleRowsChange = jest.fn();
    const { rerender } = renderList({ onVisibleRowsChange });
    measure({ a: 100, b: 170 });
    scrollList(60);
    reportViewable(['a', 'b']);
    expect(onVisibleRowsChange).toHaveBeenLastCalledWith(['a', 'b']);

    rerender({ restoreId: 'b', onVisibleRowsChange });
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 170, animated: false });
  });
});

describe.each(['light', 'dark'] as const)('TransactionsList in the %s theme', (scheme) => {
  it('draws Retry after a failed page readable on the page', async () => {
    const { setTheme } = await renderWithTheme(
      <Provider store={createAppStore()}>
        <TransactionsList
          groups={groups}
          selectionKey="month"
          header={<View />}
          placeholder={<View />}
          onPressTransaction={jest.fn()}
          onDeleteTransaction={jest.fn()}
          older={{ hasMore: true, isLoading: false, hasError: true, onReached: jest.fn() }}
          onRetryPage={jest.fn()}
        />
      </Provider>,
    );
    await setTheme(scheme);

    expect(renderedContrast(screen.getByText('Retry'), colorThemes[scheme].colors.bg)).toBeGreaterThanOrEqual(
      AA_NORMAL,
    );
  });
});
