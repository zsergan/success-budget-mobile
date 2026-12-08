import type { ReactElement } from 'react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ViewToken } from 'react-native';
import { ActivityIndicator, ScrollView, SectionList, Text, TouchableOpacity, View } from 'react-native';

import type { Money } from '@api/dto';
import { TransactionCard, useTabBarInset } from '@components';
import { useScreenRefresh, useTheme, useThemedStyles } from '@hooks';
import type { TransactionModel } from '@api/models';
import type { DayGroup } from '@shared/utils';
import { formatSignedAmount, toCents } from '@shared/utils';
import { FAB_SCROLL_CLEARANCE } from '@shared/constants';

import createStyles from './style';
import useListGeometry, { FramesProvider, MeasuredCell, VISIBLE_PERCENT } from './useListGeometry';

interface Section {
  key: string;
  title: string;
  total: Money | null;
  /** The first header sits right under the filter bar and takes a smaller gap above it. */
  isFirst: boolean;
  data: TransactionModel[];
}

const ItemSeparator = () => {
  const styles = useThemedStyles(createStyles);

  return <View style={styles.itemSeparator} />;
};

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
}

interface Placement {
  contentTop: number;
  offsetFor: (id: string, viewPosition: number) => number | null;
}

// Whether the row is in the list to scroll to.
const scrollToRow = (
  list: SectionList<TransactionModel, Section> | null,
  groups: Group[],
  target: ScrollTarget,
  { contentTop, offsetFor }: Placement,
) => {
  const sectionIndex = groups.findIndex((group) => group.items.some(({ id }) => id === target.id));
  if (sectionIndex < 0) return false;

  const offset = offsetFor(target.id, target.viewPosition);
  if (offset !== null) {
    list?.getScrollResponder()?.scrollTo({ y: offset, animated: true });
    return true;
  }

  // Not measured: the list estimates the row's place, the header's height taken off its viewport.
  // SectionList counts the section's header as its item 0.
  const itemIndex = groups[sectionIndex].items.findIndex(({ id }) => id === target.id) + 1;
  const { viewPosition } = target;
  list?.scrollToLocation({ sectionIndex, itemIndex, viewPosition, viewOffset: contentTop * (1 - viewPosition) });
  return true;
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
  // A scroll that had to land near the row, not on it, is repeated once the row is rendered and measured.
  const awaitsExactRef = useRef(false);
  const seenRef = useRef<{ id: string | null; onSeen?: () => void; onVisibleRows?: (ids: string[]) => void }>({
    id: null,
  });
  // Rows count as on screen only where the glass header leaves them in sight.
  const onVisibleChange = useCallback((ids: string[]) => {
    const { id, onSeen, onVisibleRows } = seenRef.current;

    onVisibleRows?.(ids);
    if (id && ids.includes(id)) onSeen?.();
  }, []);
  const geometry = useListGeometry(contentTop, onVisibleChange);
  const { visibleIdsRef, setViewable, offsetFor } = geometry;
  const sections: Section[] = groups.map((group, index) => ({
    key: group.key,
    title: group.label,
    total: group.total,
    isFirst: index === 0,
    data: group.items,
  }));

  // A lit row is brought to the middle; a restored one to the top of the list.
  const targetId = highlightId ?? restoreId;
  const target = useMemo<ScrollTarget | null>(
    () =>
      highlightId ? { id: highlightId, viewPosition: 0.4 } : restoreId ? { id: restoreId, viewPosition: 0 } : null,
    [highlightId, restoreId],
  );

  const shownKeyRef = useRef(selectionKey);
  useEffect(() => {
    if (shownKeyRef.current === selectionKey) return;

    shownKeyRef.current = selectionKey;
    listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  }, [selectionKey]);

  useEffect(() => {
    if (!target) {
      scrolledToRef.current = null;
      awaitsExactRef.current = false;
      return;
    }
    if (scrolledToRef.current === target.id) return;

    // The header's height is read at the moment of the scroll; a later change alone doesn't move the list again.
    if (scrollToRow(listRef.current, groups, target, { contentTop, offsetFor })) {
      scrolledToRef.current = target.id;
      // A row not measured yet is landed on in onRowLayout; only then is the restore done.
      if (!awaitsExactRef.current && target.id === restoreId) onRestored?.();
    }
  }, [groups, target, restoreId, onRestored, contentTop, offsetFor]);

  const onRowLayout = () => {
    if (!awaitsExactRef.current) return;

    awaitsExactRef.current = false;
    if (target) scrollToRow(listRef.current, groups, target, { contentTop, offsetFor });
    if (target?.id === restoreId) onRestored?.();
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
        onLayout={geometry.onLayout}
        onContentSizeChange={geometry.onContentSizeChange}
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
        ItemSeparatorComponent={ItemSeparator}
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
        onScrollToIndexFailed={({ averageItemLength, index }) => {
          awaitsExactRef.current = true;
          listRef.current?.getScrollResponder()?.scrollTo({ y: averageItemLength * index, animated: false });
        }}
        viewabilityConfig={VIEWABILITY}
        onViewableItemsChanged={onViewableItemsChanged}
        renderSectionHeader={({ section }) => (
          <View style={[styles.groupHeader, section.isFirst ? styles.groupHeaderFirst : styles.groupHeaderSpaced]}>
            <Text style={styles.groupLabel}>{section.title}</Text>

            {section.total !== null && (
              <Text style={[styles.groupTotal, toCents(section.total) > 0 && styles.groupTotalPositive]}>
                {formatSignedAmount(section.total, currencyCode)}
              </Text>
            )}
          </View>
        )}
        renderItem={({ item }) => {
          const card = (
            <TransactionCard
              transaction={item}
              currencyCode={currencyCode}
              isHighlighted={item.id === highlightId}
              onPress={onPressTransaction}
              onDelete={onDeleteTransaction}
            />
          );

          return item.id === targetId ? <View onLayout={onRowLayout}>{card}</View> : card;
        }}
      />
    </FramesProvider>
  );
};

export default TransactionsList;
