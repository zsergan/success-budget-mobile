import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useNavigation, useRoute } from '@react-navigation/native';

import {
  Banner,
  BottomSheetModal as BottomModal,
  GlassHeader,
  RangePickerSheet,
  ScreenFrame,
  SpacesSheet,
  useGlassHeader,
  useTransactionFlow,
} from '@components';
import { usePeriod, useRefreshOnReturn, useThemedStyles } from '@hooks';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { selectProfileId } from '@redux/state/profile/selectors';
import { selectCurrentSpaceId } from '@redux/state/space/selectors';
import { activateSpace } from '@redux/state/space/thunks';
import { rangeSelection } from '@redux/state/transactionFlow/selection';
import { ScreenNames, TransactionType } from '@shared/enums';
import type { StatsStackNavigationProp, StatsStackScreenProps } from '@shared/types';
import { deviceCalendarDate, formatRangeLabel, isCurrentMonth, monthPeriodOf, parseDateKey } from '@shared/utils';
import StatsEmptyState from './components/StatsEmptyState/StatsEmptyState';
import StatsFailure from './components/StatsFailure/StatsFailure';
import StatsHeader from './components/StatsHeader/StatsHeader';
import StatsList from './components/StatsList/StatsList';
import { formatPeriodWord } from './format';
import { toHistoryFilter } from './historyFilter';
import useSpaceStatus from './hooks/useSpaceStatus';
import useStatsData from '@hooks/useStatsData';
import useStatsSelection from './hooks/useStatsSelection';
import useUpdateFailure from './hooks/useUpdateFailure';
import type { BreakdownGroup } from './statsItems';
import { buildStatsItems, getPreviewHiddenKeys, toGroups } from './statsItems';
import { getStatsViewState } from './statsViewState';
import createStyles from './style';

// The title row, the range and the presets, 44 pt each.
const ESTIMATED_HEADER_ROWS = 132;

const StatsScreen = () => {
  const styles = useThemedStyles(createStyles);
  const header = useGlassHeader(ESTIMATED_HEADER_ROWS);
  const reportRef = useRef<View>(null);
  const navigation = useNavigation<StatsStackNavigationProp<ScreenNames.STATS_OVERVIEW_SCREEN>>();
  const rangePickerRef = useRef<BottomSheetModal>(null);
  const spacesSheetRef = useRef<BottomSheetModal>(null);
  const { period, range, canReset, applyPeriod, selectCurrent, resetPeriod } = usePeriod();
  const { openCreate } = useTransactionFlow(rangeSelection(range));
  const spaceId = useAppSelector(selectCurrentSpaceId);
  const selfId = useAppSelector(selectProfileId);
  const selection = useStatsSelection(JSON.stringify([spaceId, range.from, range.to]));
  const { breakdownType, mode } = selection;
  const {
    summary,
    trend,
    breakdown,
    refresh,
    refreshIfStale,
    isUpdating,
    failedUpdateAttempt,
    retryFailed,
    loadFailed,
    loadError,
    accessDenied,
  } = useStatsData(range, breakdownType);
  useRefreshOnReturn(refreshIfStale);

  // Home's request: its month, type and grouping, once, and only in the space it was made in.
  const focus = useRoute<StatsStackScreenProps<ScreenNames.STATS_OVERVIEW_SCREEN>['route']>().params?.focus;
  useEffect(() => {
    if (!focus) return;

    navigation.setParams({ focus: undefined });
    if (focus.spaceId !== spaceId) return;
    applyPeriod(monthPeriodOf(focus.month));
    selection.focus(focus.transactionType, focus.mode);
  }, [navigation, focus, spaceId, applyPeriod, selection]);

  const dispatch = useAppDispatch();
  const space = useSpaceStatus();

  const selectSpace = (id: number) => {
    dispatch(activateSpace(id));
    spacesSheetRef.current?.dismiss();
  };

  const createSpace = () => {
    spacesSheetRef.current?.dismiss();
    navigation.navigate(ScreenNames.CREATE_SPACE_SCREEN);
  };

  // A space needs no setup before its first transaction: the form opens at once.
  const addTransaction = () => openCreate(TransactionType.EXPENSE);

  // Without a space the stats are skipped, so they could never leave their placeholders.
  const failure =
    space.status === 'failed' ? (
      <StatsFailure variant="spacesFailed" error={space.error} onAction={space.retry} />
    ) : space.status === 'missing' && space.spaces.length === 0 ? (
      <StatsFailure variant="noSpaces" onAction={createSpace} />
    ) : space.status === 'missing' ? (
      <StatsFailure variant="noSpaceSelected" onAction={() => spacesSheetRef.current?.present()} />
    ) : accessDenied ? (
      <StatsFailure variant="noAccess" error={loadError} onAction={() => navigation.navigate(ScreenNames.HOME_TAB)} />
    ) : loadFailed ? (
      <StatsFailure variant="loadFailed" error={loadError} onAction={retryFailed} />
    ) : null;

  const updateFailure = useUpdateFailure({
    attempt: failure ? null : failedUpdateAttempt,
    isUpdating,
    retryFailed,
  });

  const viewState = getStatsViewState(summary.data);
  // Neither block shows an earlier cycle's answer, so both come from the current one.
  const isSameCycle = [summary, breakdown].every((block) => !block.isUpdating && !block.updateFailed);
  const showsBlocks = !failure && (viewState === 'data' || viewState === 'pending');
  // The groups the category preview leaves out. An expanded Other or a pick among them keeps the full list open, so
  // neither is ever out of sight, even when a refresh grows the list past the preview.
  const previewHidden = breakdown.data ? getPreviewHiddenKeys(toGroups(breakdown.data, mode), mode) : [];
  const isFullList =
    selection.isFullList ||
    (selection.isOtherExpanded && previewHidden.includes('other')) ||
    (selection.selectedSegmentKey !== null && previewHidden.includes(selection.selectedSegmentKey));
  const items = showsBlocks
    ? buildStatsItems({
        breakdown: breakdown.data,
        cycleSummary: isSameCycle ? summary.data : undefined,
        mode,
        isOtherExpanded: selection.isOtherExpanded,
        isFullList,
      })
    : [];

  // A pick whose group a refresh took away is dropped, so it does not come back with the group.
  const donut = items.find((item) => item.kind === 'donut');
  const isSegmentShown = !!donut && donut.groups.some((group) => group.key === selection.selectedSegmentKey);
  if (breakdown.data && selection.selectedSegmentKey !== null && !isSegmentShown) selection.selectSegment(null);
  const selectedSegmentKey = isSegmentShown ? selection.selectedSegmentKey : null;

  const openTransactions = (group: BreakdownGroup) => {
    const filter = breakdown.data && spaceId !== null && toHistoryFilter(group, breakdown.data, spaceId, selfId);
    if (filter) navigation.navigate(ScreenNames.STATS_TRANSACTIONS_SCREEN, { filter });
  };

  const monthLabel = range.from.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const lastTransactionDate = summary.data?.last_transaction_date;

  const placeholder = failure ? (
    failure
  ) : viewState === 'noHistory' ? (
    <StatsEmptyState variant="noHistory" onAddTransaction={addTransaction} />
  ) : viewState === 'future' ? (
    <StatsEmptyState variant="future" rangeLabel={formatRangeLabel(range)} onReset={resetPeriod} />
  ) : viewState === 'emptyPeriod' && lastTransactionDate ? (
    <StatsEmptyState
      variant="emptyPeriod"
      rangeLabel={isCurrentMonth(period) ? monthLabel : formatRangeLabel(range)}
      isCurrentMonth={isCurrentMonth(period)}
      lastTransactionDate={lastTransactionDate}
      onReset={canReset ? resetPeriod : undefined}
      onOpenLastMonth={() => applyPeriod(monthPeriodOf(parseDateKey(lastTransactionDate)))}
    />
  ) : null;

  return (
    <>
      <BottomModal ref={rangePickerRef} dynamicSizing>
        <RangePickerSheet period={period} onApply={applyPeriod} />
      </BottomModal>

      <BottomModal ref={spacesSheetRef} dynamicSizing>
        <SpacesSheet spaces={space.spaces} currentSpaceId={spaceId} onSelect={selectSpace} onCreateNew={createSpace} />
      </BottomModal>

      <ScreenFrame edges={['left', 'right']}>
        <View style={styles.root} onTouchStart={selection.handleScreenTouch}>
          <BlurTargetView ref={reportRef} style={styles.root}>
            <StatsList
              contentTop={header.contentTop}
              header={
                updateFailure.isShown && !failure ? (
                  <View style={styles.banner}>
                    <Banner
                      tone="danger"
                      text="Couldn’t update. You’re seeing the last loaded data."
                      actionLabel="Retry"
                      isBusy={updateFailure.isRetrying}
                      onAction={updateFailure.retry}
                    />
                  </View>
                ) : undefined
              }
              items={items}
              summary={summary}
              trend={trend}
              breakdown={breakdown}
              selectedTrendKey={selection.selectedTrendKey}
              onSelectTrend={selection.selectTrend}
              onTrendTouch={selection.markTrendTouch}
              periodLabel={formatPeriodWord({
                type: period.kind === 'custom' ? 'custom' : period.unit,
                start_date: deviceCalendarDate(range.from),
                end_date: deviceCalendarDate(range.to),
              })}
              isCustom={period.kind === 'custom'}
              placeholder={placeholder}
              breakdownType={breakdownType}
              mode={mode}
              selectedSegmentKey={selectedSegmentKey}
              onSelectSegment={(key) => selection.selectSegment(key, key !== null && previewHidden.includes(key))}
              isOtherExpanded={selection.isOtherExpanded}
              onToggleFullList={() => (isFullList ? selection.showPreview(previewHidden) : selection.showFullList())}
              onBreakdownTypeChange={selection.changeBreakdownType}
              onModeChange={selection.changeMode}
              onToggleOther={selection.toggleOther}
              onOpenHistory={openTransactions}
              refresh={refresh}
              isRefreshing={isUpdating}
            />
          </BlurTargetView>

          {/* The report scrolls under its space and period. */}
          <GlassHeader
            rowsHeight={header.rowsHeight}
            onRowsHeight={header.onRowsHeight}
            blurTarget={reportRef}
            rowsStyle={styles.headerRows}
          >
            <StatsHeader
              period={period}
              onPresetPress={selectCurrent}
              onOpenPicker={() => rangePickerRef.current?.present()}
              onReset={resetPeriod}
            />
          </GlassHeader>
        </View>
      </ScreenFrame>
    </>
  );
};

export default StatsScreen;
