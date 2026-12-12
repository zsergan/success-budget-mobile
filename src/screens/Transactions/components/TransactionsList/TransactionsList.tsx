import type { ReactElement } from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ViewToken } from 'react-native';
import { ActivityIndicator, ScrollView, SectionList, Text, TouchableOpacity, View } from 'react-native';

import type { Money } from '@api/dto';
import { TransactionCard, useTabBarInset } from '@components';
import { useScreenRefresh, useTheme, useThemedStyles } from '@hooks';
import type { TransactionModel } from '@api/models';
import type { DayGroup } from '@shared/utils';
import { FAB_SCROLL_CLEARANCE } from '@shared/constants';
import DayHeader from '../DayHeader/DayHeader';

import createStyles from './style';
import useListGeometry, { FramesProvider, MeasuredCell, VISIBLE_PERCENT } from './useListGeometry';

interface Section {
  key: string;
  name: string;
  detail: string;
  total: Money | null;
  data: TransactionModel[];
}

type Group = DayGroup & { total: Money | null };

interface Props {
  groups: Group[];
  // Which history is listed; a new one starts at the top.
  selectionKey: string;
  currencyCode?: string;
  header: ReactElement;
  // Shown in place of the groups while there are none (loading, empty or error states).
  placeholder: ReactElement;
  onPressTransaction: (transaction: TransactionModel) => void;
  onDeleteTransaction: (transaction: TransactionModel, onSettled: () => void) => void;
  // A row to bring into view and light up once it is in the list.
  highlightId?: string | null;
  // Called once the highlighted row is actually on screen.
  onHighlightSeen?: () => void;
  // A row to bring back to the top of the list, unlit, once it is listed.
  restoreId?: string | null;
  // Called once that row is in place, so the caller can drop it and it is never scrolled to again.
  onRestored?: () => void;
  // The rows on screen, top first, whenever they change.
  onVisibleRowsChange?: (ids: string[]) => void;
  older?: PageEdge;
  newer?: PageEdge;
  onRetryPage?: () => void;
  // A pull asks for the list again; a tap on its tab scrolls it up or, at the top, does the same.
  refresh?: () => void;
  isRefreshing?: boolean;
  // Where the first content starts under a fixed glass header, which the list scrolls under.
  contentTop?: number;
}

interface PageEdge {
  hasMore: boolean;
  isLoading: boolean;
  hasError: boolean;
  // Called whenever this edge comes near; the caller decides whether a page is due.
  onReached: () => void;
}

// About half to one screen before an edge, so the next page is usually there before the user is.
const EDGE_THRESHOLD = 0.75;

const PageStatus = ({ edge, onRetry }: { edge?: PageEdge; onRetry?: () => void }) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  if (edge?.hasError)
    return (
      <View style={styles.pageStatus}>
        <Text style={styles.pageError}>Couldn’t load more</Text>
        <TouchableOpacity onPress={onRetry} hitSlop={12} accessibilityRole="button">
          <Text style={styles.pageRetry}>Retry</Text>
        </TouchableOpacity>
      </View>
    );

  return edge?.isLoading ? (
    <ActivityIndicator style={styles.pageStatus} color={colors.accent} testID="history-loading-page" />
  ) : null;
};

const VIEWABILITY = { itemVisiblePercentThreshold: VISIBLE_PERCENT };

interface ScrollTarget {
  id: string;
  // Where in the space under the header the row goes: 0 its top, 1 its bottom.
  viewPosition: number;
  // A lit row is scrolled to; a restored one is put back at once, before pages loading above can shift it mid-scroll.
  animated: boolean;
}

interface Placement {
  contentTop: number;
  offsetFor: (id: string, viewPosition: number) => { y: number; isAtEnd: boolean } | null;
  // More rows may still load below, so a list that ends too soon now may not later.
  canGrow: boolean;
}

// The rows from the first place where the list's days and rows differ on: only these can have moved.
export const rowsFromFirstChange = (previous: Group[], next: Group[]) => {
  const sequence = (groups: Group[]) =>
    groups.flatMap(({ key, items }) => [`day:${key}`, ...items.map(({ id }) => id)]);
  const [before, after] = [sequence(previous), sequence(next)];
  const changed = after.findIndex((entry, index) => entry !== before[index]);

  return changed < 0 ? [] : after.slice(changed).filter((entry) => !entry.startsWith('day:'));
};

// Whether the row is in the list, and whether the scroll lands on it or only near it.
const scrollToRow = (
  list: SectionList<TransactionModel, Section> | null,
  groups: Group[],
  target: ScrollTarget,
  { contentTop, offsetFor, canGrow }: Placement,
): 'missing' | 'exact' | 'near' => {
  const sectionIndex = groups.findIndex((group) => group.items.some(({ id }) => id === target.id));
  if (sectionIndex < 0) return 'missing';

  const place = offsetFor(target.id, target.viewPosition);
  if (place) {
    list?.getScrollResponder()?.scrollTo({ y: place.y, animated: target.animated });
    return place.isAtEnd && canGrow ? 'near' : 'exact';
  }

  // Not measured: the list estimates the row's place, the header's height taken off its viewport, maybe from cells
  // measured before the rows were replaced. SectionList counts the section's header as its item 0.
  const itemIndex = groups[sectionIndex].items.findIndex(({ id }) => id === target.id) + 1;
  const { viewPosition, animated } = target;
  list?.scrollToLocation({
    sectionIndex,
    itemIndex,
    viewPosition,
    viewOffset: contentTop * (1 - viewPosition),
    animated,
  });
  return 'near';
};

const TransactionsList = ({
  groups,
  selectionKey,
  currencyCode,
  header,
  placeholder,
  onPressTransaction,
  onDeleteTransaction,
  highlightId = null,
  onHighlightSeen,
  restoreId = null,
  onRestored,
  onVisibleRowsChange,
  older,
  newer,
  onRetryPage,
  refresh,
  isRefreshing,
  contentTop = 0,
}: Props) => {
  const styles = useThemedStyles(createStyles);
  const { obstruction } = useTabBarInset();
  const listRef = useRef<SectionList<TransactionModel, Section>>(null);
  const screenRefresh = useScreenRefresh({
    scrollRef: listRef,
    refresh,
    isBusy: isRefreshing,
    progressViewOffset: contentTop || undefined,
  });
  const scrolledToRef = useRef<string | null>(null);
  // The row a scroll could only land near: it is landed on once it reports where it now sits.
  const awaitedRef = useRef<string | null>(null);
  const seenRef = useRef<{ id: string | null; onSeen?: () => void; onVisibleRows?: (ids: string[]) => void }>({
    id: null,
  });
  // Rows count as on screen only where the glass header leaves them in sight.
  const onVisibleChange = useCallback((ids: string[]) => {
    const { id, onSeen, onVisibleRows } = seenRef.current;

    onVisibleRows?.(ids);
    if (id && ids.includes(id)) onSeen?.();
  }, []);
  const landOnAwaitedRef = useRef<(id: string) => void>(() => {});
  const onRowMeasured = useCallback((id: string) => landOnAwaitedRef.current(id), []);
  const geometry = useListGeometry(contentTop, onVisibleChange, onRowMeasured);
  const { visibleIdsRef, setViewable, offsetFor, invalidate } = geometry;
  const canGrow = !!older?.hasMore && !older.hasError;
  const sections: Section[] = groups.map((group) => ({
    key: group.key,
    name: group.name,
    detail: group.detail,
    total: group.total,
    data: group.items,
  }));

  // A lit row is brought to the middle; a restored one to the top of the list.
  const target = useMemo<ScrollTarget | null>(
    () =>
      highlightId
        ? { id: highlightId, viewPosition: 0.4, animated: true }
        : restoreId
          ? { id: restoreId, viewPosition: 0, animated: false }
          : null,
    [highlightId, restoreId],
  );

  const shownKeyRef = useRef(selectionKey);
  useEffect(() => {
    if (shownKeyRef.current === selectionKey) return;

    shownKeyRef.current = selectionKey;
    listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  }, [selectionKey]);

  // Before any row of the new commit reports, so only reports from now on count as where moved rows sit.
  const shownGroupsRef = useRef(groups);
  useLayoutEffect(() => {
    invalidate(rowsFromFirstChange(shownGroupsRef.current, groups));
    shownGroupsRef.current = groups;
  }, [groups, invalidate]);

  useEffect(() => {
    if (!target) {
      scrolledToRef.current = null;
      awaitedRef.current = null;
      return;
    }
    if (scrolledToRef.current === target.id) return;

    // The header's height is read at the moment of the scroll; a later change alone doesn't move the list again.
    const landing = scrollToRow(listRef.current, groups, target, { contentTop, offsetFor, canGrow });
    if (landing === 'missing') return;

    scrolledToRef.current = target.id;
    awaitedRef.current = landing === 'near' ? target.id : null;
    if (landing === 'exact' && target.id === restoreId) onRestored?.();
  }, [groups, target, restoreId, onRestored, contentTop, offsetFor, canGrow]);

  useEffect(() => {
    landOnAwaitedRef.current = (id) => {
      const place = target && awaitedRef.current === id ? offsetFor(id, target.viewPosition) : null;
      if (!target || !place) return;

      listRef.current?.getScrollResponder()?.scrollTo({ y: place.y, animated: target.animated });
      if (place.isAtEnd && canGrow) return;

      awaitedRef.current = null;
      if (id === restoreId) onRestored?.();
    };
  }, [target, restoreId, onRestored, offsetFor, canGrow]);

  // The user took over: the row is not chased any further, and a restore is over.
  const onScrollBeginDrag = () => {
    const id = awaitedRef.current;
    awaitedRef.current = null;
    if (id && id === restoreId) onRestored?.();
  };

  // A row already on screen when it is picked counts as seen at once.
  useEffect(() => {
    seenRef.current = { id: highlightId, onSeen: onHighlightSeen, onVisibleRows: onVisibleRowsChange };
    if (highlightId && visibleIdsRef.current.includes(highlightId)) onHighlightSeen?.();
  }, [highlightId, onHighlightSeen, onVisibleRowsChange, visibleIdsRef]);

  // The list refuses a new handler once mounted, so it reads the current row from a ref.
  // A day's header is viewable too, with its section as the item: only rows are passed on.
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<TransactionModel>[] }) =>
      setViewable(viewableItems.flatMap(({ item, isViewable }) => (isViewable && item?.id ? [item.id] : []))),
    [setViewable],
  );

  return (
    <FramesProvider value={geometry.reportFrame}>
      <SectionList
        ref={listRef}
        testID="transactions-list"
        {...screenRefresh}
        onScroll={(event) => {
          screenRefresh.onScroll(event);
          geometry.onScroll(event);
        }}
        onScrollBeginDrag={onScrollBeginDrag}
        onLayout={(event) => {
          geometry.onLayout(event);
          // A row can report before the list knows its own height, which its exact place depends on.
          if (awaitedRef.current) landOnAwaitedRef.current(awaitedRef.current);
        }}
        onContentSizeChange={(width, height) => {
          geometry.onContentSizeChange(width, height);
          // Rows loaded below may let a row the list ended too soon for reach its place.
          if (awaitedRef.current) landOnAwaitedRef.current(awaitedRef.current);
        }}
        CellRendererComponent={MeasuredCell}
        style={styles.body}
        contentContainerStyle={[styles.container, { paddingBottom: obstruction + FAB_SCROLL_CLEARANCE }]}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        scrollIndicatorInsets={contentTop ? { top: contentTop } : undefined}
        // Scrolling the results puts the keyboard away; a tap on a row still opens it at once.
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        // The clearance is in the header (child 0), not the container's padding, which the position keeping below would
        // cancel at the top: there a taller glass header pushes the rows down instead of covering them.
        ListHeaderComponent={
          <>
            {contentTop > 0 && <View style={{ height: contentTop }} />}
            {header}
            <PageStatus edge={newer} onRetry={onRetryPage} />
          </>
        }
        ListEmptyComponent={placeholder}
        ListFooterComponent={<PageStatus edge={older} onRetry={onRetryPage} />}
        onEndReached={sections.length > 0 ? older?.onReached : undefined}
        onEndReachedThreshold={EDGE_THRESHOLD}
        onStartReached={sections.length > 0 ? newer?.onReached : undefined}
        onStartReachedThreshold={EDGE_THRESHOLD}
        // While newer pages remain, rows added or dropped above keep the visible row in place; a dropped page lies
        // within the default 21-screen render window, so that row stays mounted.
        maintainVisibleContentPosition={newer?.hasMore ? { minIndexForVisible: 1 } : undefined}
        // Natively it stays on, as switching it on reuses a stale anchor. At the newest record it holds the header
        // (child 0), so what loads or changes height under it never moves the screen, and a new row shows up at the top.
        renderScrollComponent={(props) => (
          <ScrollView
            {...props}
            maintainVisibleContentPosition={{
              minIndexForVisible: props.maintainVisibleContentPosition?.minIndexForVisible ?? 0,
            }}
          />
        )}
        // Rows far below are not measured yet: scroll near the row, then onto it once it renders.
        onScrollToIndexFailed={({ averageItemLength, index }) =>
          listRef.current?.getScrollResponder()?.scrollTo({ y: averageItemLength * index, animated: false })
        }
        viewabilityConfig={VIEWABILITY}
        onViewableItemsChanged={onViewableItemsChanged}
        // A day's card is drawn by its rows: the first and last round its corners, the others continue it.
        renderSectionHeader={({ section }) => (
          <DayHeader
            style={styles.dayHeader}
            name={section.name}
            detail={section.detail}
            total={section.total}
            currencyCode={currencyCode}
          />
        )}
        renderItem={({ item, index, section }) => (
          <TransactionCard
            transaction={item}
            currencyCode={currencyCode}
            edges={{ top: index === 0, bottom: index === section.data.length - 1 }}
            isHighlighted={item.id === highlightId}
            onPress={onPressTransaction}
            onDelete={onDeleteTransaction}
          />
        )}
      />
    </FramesProvider>
  );
};

export default TransactionsList;
