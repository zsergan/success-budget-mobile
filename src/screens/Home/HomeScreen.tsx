import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { skipToken } from '@reduxjs/toolkit/query';

import type { AssignmentBreakdownItem } from '@api/dto';
import type { AssignmentKey } from '@api/models';
import {
  Banner,
  Fab,
  GlassHeader,
  PendingWritesBanner,
  RefreshBanner,
  ScreenFrame,
  SpaceSwitcher,
  useGlassHeader,
  useTabBarInset,
  useTransactionFlow,
} from '@components';
import {
  useBalanceVisibility,
  useRefreshFailure,
  useRefreshOnReturn,
  useScreenRefresh,
  useSpaceRefresh,
  useThemedStyles,
} from '@hooks';
import useStatsData from '@hooks/useStatsData';
import type { ExplainsRead } from '@redux/api/explainedReads';
import { getLoadState } from '@redux/api/loadState';
import { useAppSelector, useRecentArg, useSpaceArg } from '@redux/hooks';
import { limitApi, useGetLimitsQuery } from '@redux/state/limit/api';
import { selectProfileId } from '@redux/state/profile/selectors';
import { spaceApi, useGetSpacesQuery } from '@redux/state/space/api';
import {
  selectCurrentSpace,
  selectCurrentSpaceCurrencyCode,
  selectIsPersonalSpace,
} from '@redux/state/space/selectors';
import type { RecentTransactionsArg } from '@redux/state/transaction/api';
import { transactionApi, useGetRecentTransactionsQuery } from '@redux/state/transaction/api';
import type { ViewSelection } from '@redux/state/transactionFlow/selection';
import { rangeSelection } from '@redux/state/transactionFlow/selection';
import { ScreenNames, TransactionType } from '@shared/enums';
import type { MainTabScreenProps } from '@shared/types';
import { FAB_SCROLL_CLEARANCE } from '@shared/constants';
import AmountsToggle from './components/AmountsToggle/AmountsToggle';
import AssignmentSpending from './components/AssignmentSpending/AssignmentSpending';
import HomeEmpty from './components/HomeEmpty/HomeEmpty';
import LimitsOverview from './components/LimitsOverview/LimitsOverview';
import MonthNavigator from './components/MonthNavigator/MonthNavigator';
import MonthNet from './components/MonthNet/MonthNet';
import RecentTransactions from './components/RecentTransactions/RecentTransactions';
import TopSpending from './components/TopSpending/TopSpending';
import { homeLimits } from './homeFigures';
import useHomeMonth from './hooks/useHomeMonth';

import createStyles from './style';

interface Props extends MainTabScreenProps<ScreenNames.HOME_TAB> {}

// The space and month rows, 44 pt each.
const ESTIMATED_HEADER_ROWS = 88;

const monthName = (date: Date, withYear = false) =>
  date.toLocaleString('en-US', { month: 'long', ...(withYear && { year: 'numeric' }) });

// One month of the space: its net, where the expenses went and to whom, and its latest records. Every block reads
// the same month in the device's zone, and the totals are the server's, never sums of the rows on screen.
const HomeScreen = ({ navigation, route }: Props) => {
  useSpaceRefresh();
  const styles = useThemedStyles(createStyles);
  const scrollRef = useRef<ScrollView>(null);
  const dashboardRef = useRef<View>(null);
  // The dashboard starts below the fixed header and scrolls under it.
  const header = useGlassHeader(ESTIMATED_HEADER_ROWS);
  const { contentTop } = header;
  const space = useAppSelector(selectCurrentSpace);
  const isPersonal = useAppSelector(selectIsPersonalSpace);
  const currencyCode = useAppSelector(selectCurrentSpaceCurrencyCode);
  const selfId = useAppSelector(selectProfileId);
  const { isHidden, toggle } = useBalanceVisibility();
  const { obstruction } = useTabBarInset();

  const month = useHomeMonth();
  const { range, isCurrent, showMonthOf } = month;
  const stats = useStatsData(range, TransactionType.EXPENSE, { withTrend: false });
  useRefreshOnReturn(stats.refreshIfStale);
  const recentArg = useRecentArg(range);
  const recentQuery = useGetRecentTransactionsQuery(recentArg);
  const activity = getLoadState(recentQuery);
  // Limits count the device's current month only, so another month shows none.
  const limitsQuery = useGetLimitsQuery(useSpaceArg());
  const limits = limitsQuery.currentData;
  const shownLimits = isCurrent && limits ? homeLimits(limits) : null;
  const limitsRefreshFailed = !!shownLimits && getLoadState(limitsQuery).hasRefreshError;
  // Skipped without a space, so the cache a sign-out empties is not asked for again from here.
  const spacesQuery = useGetSpacesQuery(space ? undefined : skipToken);
  const spacesRefreshFailed = getLoadState(spacesQuery).hasRefreshError;

  // A new record is dated today whatever month is shown; one saved outside it brings Home to its month on View.
  const { fromDate, toDate } = rangeSelection(range);
  const selection = useMemo<ViewSelection>(() => ({ fromDate, toDate, origin: 'home' }), [fromDate, toDate]);
  const { openCreate, openDetails } = useTransactionFlow(selection);

  const spaceId = space?.id ?? null;
  const showMonth = route.params?.showMonth;
  useEffect(() => {
    if (!showMonth) return;

    navigation.setParams({ showMonth: undefined });
    if (showMonth.spaceId === spaceId) showMonthOf(showMonth.month);
  }, [navigation, showMonth, spaceId, showMonthOf]);

  const summary = stats.summary.data;
  const breakdown = stats.breakdown.data;
  const isFresh = summary?.has_any_transactions === false;
  const isEmptyMonth = !!summary && summary.has_any_transactions && summary.transactions_count === 0;
  // What is shown stays, flagged, when a refresh of any block could not bring it up to date.
  const refreshFailed = stats.updateFailed || activity.hasRefreshError || limitsRefreshFailed || spacesRefreshFailed;
  const anchor = fromDate;
  const currentName = monthName(new Date());
  const previewMonth = monthName(range.from, range.from.getFullYear() !== new Date().getFullYear());

  // Another space or month is read from its top; a refresh of the same one leaves the scroll where it is.
  const shownKey = `${spaceId}:${anchor}`;
  const shownKeyRef = useRef(shownKey);
  useEffect(() => {
    if (shownKeyRef.current === shownKey) return;

    shownKeyRef.current = shownKey;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [shownKey]);

  const retry = () => {
    stats.retryFailed();
    recentQuery.refetch();
    if (limitsRefreshFailed) limitsQuery.refetch();
    if (spacesRefreshFailed) spacesQuery.refetch();
  };
  const isUpdating = stats.isUpdating || recentQuery.isFetching || limitsQuery.isFetching || spacesQuery.isFetching;
  // The reads behind `refreshFailed`, each while what it would leave on screen is shown.
  const explainsRefresh: ExplainsRead = (endpointName, args) => {
    const arg = args as Partial<RecentTransactionsArg> | undefined;

    switch (endpointName) {
      case transactionApi.endpoints.getRecentTransactions.name:
        return (
          recentQuery.currentData !== undefined &&
          recentArg !== skipToken &&
          arg?.spaceId === recentArg.spaceId &&
          arg.fromDate === recentArg.fromDate &&
          arg.toDate === recentArg.toDate
        );
      case limitApi.endpoints.getLimits.name:
        return !!shownLimits && arg?.spaceId === spaceId;
      case spaceApi.endpoints.getSpaces.name:
        return spacesQuery.currentData !== undefined;
      default:
        return stats.explainsRefresh(endpointName, args);
    }
  };
  const refreshFailure = useRefreshFailure({ failed: refreshFailed, isUpdating, retry, explains: explainsRefresh });

  const screenRefresh = useScreenRefresh({
    scrollRef,
    refresh: () => {
      stats.refresh();
      if (!recentQuery.isUninitialized) recentQuery.refetch();
      if (!limitsQuery.isUninitialized) limitsQuery.refetch();
      if (!spacesQuery.isUninitialized) spacesQuery.refetch();
    },
    isBusy: isUpdating,
    progressViewOffset: contentTop,
  });

  const openStats = (mode: 'category' | 'assignment') => {
    if (spaceId === null) return;

    navigation.navigate(ScreenNames.STATS_TAB, {
      screen: ScreenNames.STATS_OVERVIEW_SCREEN,
      params: { focus: { spaceId, month: anchor, transactionType: TransactionType.EXPENSE, mode } },
    });
  };

  const openHistory = (filters?: { assignment: AssignmentKey; assignmentName: string }) => {
    if (spaceId === null) return;

    navigation.navigate(ScreenNames.TRANSACTIONS_TAB, {
      focus: { spaceId, month: anchor, ...(filters && { transactionType: TransactionType.EXPENSE, ...filters }) },
    });
  };

  const openAssignment = (item: AssignmentBreakdownItem, name: string) =>
    openHistory({ assignment: item.key as AssignmentKey, assignmentName: name });

  return (
    <>
      <ScreenFrame edges={['left', 'right']}>
        <BlurTargetView ref={dashboardRef} style={styles.body}>
          <ScrollView
            ref={scrollRef}
            testID="home-dashboard"
            {...screenRefresh}
            style={styles.body}
            contentContainerStyle={[
              styles.content,
              { paddingTop: contentTop, paddingBottom: obstruction + FAB_SCROLL_CLEARANCE },
            ]}
            scrollIndicatorInsets={{ top: header.rowsHeight, bottom: obstruction }}
            showsVerticalScrollIndicator={false}
          >
            {refreshFailure.isShown ? (
              <View style={styles.banner}>
                <RefreshBanner isRetrying={refreshFailure.isRetrying} onRetry={refreshFailure.retry} />
              </View>
            ) : (
              stats.isUnreconciled && (
                <View style={styles.banner}>
                  <Banner
                    tone="danger"
                    text="The figures changed while they loaded and may not add up."
                    actionLabel="Retry"
                    onAction={retry}
                  />
                </View>
              )
            )}

            <PendingWritesBanner style={styles.banner} />

            {isFresh ? (
              <HomeEmpty
                variant="fresh"
                spaceName={space?.name ?? 'this space'}
                onAddTransaction={() => openCreate(TransactionType.EXPENSE)}
              />
            ) : (
              <>
                <MonthNet
                  monthName={monthName(range.from)}
                  summary={summary}
                  isLoading={stats.summary.isLoading}
                  hasError={stats.summary.hasError}
                  currencyCode={currencyCode}
                  isHidden={isHidden}
                  onRetry={stats.summary.retry}
                />

                {isEmptyMonth ? (
                  <HomeEmpty
                    variant="emptyMonth"
                    monthName={monthName(range.from)}
                    lastDate={summary.last_transaction_date}
                    {...(!isCurrent && { currentName, onBackToCurrent: month.showCurrent })}
                  />
                ) : (
                  <>
                    {shownLimits && (
                      <LimitsOverview
                        limits={shownLimits}
                        period={limits?.period ?? null}
                        currencyCode={currencyCode}
                        isHidden={isHidden}
                        onOpen={() => navigation.navigate(ScreenNames.LIMITS_TAB)}
                      />
                    )}

                    <TopSpending
                      breakdown={breakdown}
                      isLoading={stats.breakdown.isLoading}
                      hasError={stats.breakdown.hasError}
                      currencyCode={currencyCode}
                      isHidden={isHidden}
                      onSeeBreakdown={() => openStats('category')}
                      onRetry={stats.breakdown.retry}
                    />

                    {!isPersonal && (
                      <AssignmentSpending
                        breakdown={breakdown}
                        isLoading={stats.breakdown.isLoading}
                        hasError={stats.breakdown.hasError}
                        currencyCode={currencyCode}
                        isHidden={isHidden}
                        selfId={selfId}
                        subtitle={
                          space?.member_count === 1
                            ? 'Only you are active here. Shared history stays under Whole space.'
                            : undefined
                        }
                        onOpenRow={openAssignment}
                        onSeeAll={() => openStats('assignment')}
                        onRetry={stats.breakdown.retry}
                      />
                    )}

                    <RecentTransactions
                      recent={recentQuery.currentData}
                      monthLabel={previewMonth}
                      currencyCode={currencyCode}
                      isHidden={isHidden}
                      isLoading={activity.isLoading}
                      hasError={activity.hasError}
                      onRetry={recentQuery.refetch}
                      onViewAll={() => openHistory()}
                      onPressTransaction={openDetails}
                    />
                  </>
                )}
              </>
            )}
          </ScrollView>
        </BlurTargetView>

        {/* Which space and month the dashboard is of stays in view while it scrolls under it. */}
        <GlassHeader
          testID="home-header"
          rowsHeight={header.rowsHeight}
          onRowsHeight={header.onRowsHeight}
          blurTarget={dashboardRef}
        >
          <View style={styles.headerRow}>
            <SpaceSwitcher navigation={navigation} />
            <AmountsToggle isHidden={isHidden} onToggle={toggle} />
          </View>

          <MonthNavigator
            label={monthName(range.from, true)}
            isCurrent={isCurrent}
            currentName={currentName}
            onPrevious={month.showPrevious}
            onNext={month.showNext}
            onBackToCurrent={month.showCurrent}
          />
        </GlassHeader>
      </ScreenFrame>

      <Fab onExpense={() => openCreate(TransactionType.EXPENSE)} onIncome={() => openCreate(TransactionType.INCOME)} />
    </>
  );
};

export default HomeScreen;
