import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { CommonActions } from '@react-navigation/native';

import {
  ConfirmationSheet,
  PendingWritesBanner,
  RefreshBanner,
  ScreenFrame,
  useScreenTopInset,
  useTransactionDelete,
  useTransactionFlow,
} from '@components';
import { CONTENT_GAP, EDGE_BELOW_ROWS } from '@components/GlassHeader/style';
import { useConfirmation, useRefreshFailure, useSpaceRefresh, useThemedStyles } from '@hooks';
import { useAppSelector } from '@redux/hooks';
import { selectCurrentSpaceId } from '@redux/state/space/selectors';
import { TransactionType } from '@shared/enums';
import type { ScreenNames } from '@shared/enums';
import type { HistoryFilter, StatsStackScreenProps } from '@shared/types';
import AppliedFilter from './components/AppliedFilter/AppliedFilter';
import TransactionsSkeleton from './components/Skeleton/TransactionsSkeleton';
import TransactionsEmptyState from './components/TransactionsEmptyState/TransactionsEmptyState';
import TransactionsList from './components/TransactionsList/TransactionsList';
import { feedListProps } from './feedListProps';
import useTransactionsData from './hooks/useTransactionsData';

import createStyles from './style';

// Under ScreenFrame, so it starts below the pinned header as last measured and scrolls under it. Its first line is a
// context, not a card, so at rest it starts past the header's fade (Stats → 6, nw-S7).
const ClearedList = (props: ComponentProps<typeof TransactionsList>) => (
  <TransactionsList {...props} contentTop={useScreenTopInset() + EDGE_BELOW_ROWS + CONTENT_GAP} />
);

interface Props {
  // The Stats row this list stands for; fixed for as long as the screen is open.
  filter: HistoryFilter;
  onBack: () => void;
}

const StatsTransactions = ({ filter, onBack }: Props) => {
  useSpaceRefresh();
  const styles = useThemedStyles(createStyles);
  const { lock: deleteLock, confirmation: deleteConfirmation } = useConfirmation();
  const { requestDelete } = useTransactionDelete(deleteLock);
  // The row's own selection, so an edit that takes a record out of it says why it left the list.
  const selection = useMemo(
    () => ({
      fromDate: filter.fromDate,
      toDate: filter.toDate,
      transactionType: filter.transactionType,
      ...(filter.categoryId !== undefined ? { categoryId: filter.categoryId } : { assignment: filter.assignment }),
    }),
    [filter],
  );
  const { openDetails } = useTransactionFlow(selection);

  const visibleIdsRef = useRef<string[]>([]);
  const getVisibleIds = useCallback(() => visibleIdsRef.current, []);

  const data = useTransactionsData({ filter, getVisibleIds });
  const { viewState, income, expense, currencyCode, refreshFailed, retry } = data;
  const refreshFailure = useRefreshFailure({
    failed: refreshFailed,
    isUpdating: data.isReloading,
    retry,
    explains: data.explainsRefresh,
  });

  return (
    <>
      <ScreenFrame
        edges={['top', 'left', 'right']}
        header={{ title: 'Transactions', onBack, backLabel: 'Back to Stats' }}
      >
        <ClearedList
          refresh={data.refresh}
          isRefreshing={data.isReloading}
          {...feedListProps(data)}
          onPressTransaction={openDetails}
          onDeleteTransaction={requestDelete}
          onVisibleRowsChange={(ids) => {
            visibleIdsRef.current = ids;
          }}
          header={
            <>
              <AppliedFilter
                filter={filter}
                total={filter.transactionType === TransactionType.INCOME ? income : expense}
                currencyCode={currencyCode}
              />

              <PendingWritesBanner style={styles.banner} />

              {refreshFailure.isShown && (
                <View style={styles.banner}>
                  <RefreshBanner isRetrying={refreshFailure.isRetrying} onRetry={refreshFailure.retry} />
                </View>
              )}
            </>
          }
          placeholder={
            <>
              {viewState === 'loading' && <TransactionsSkeleton />}

              {viewState === 'noMatches' && <TransactionsEmptyState variant="noMatches" />}

              {viewState === 'rangeError' && <TransactionsEmptyState variant="rangeError" onRetry={retry} />}
            </>
          }
        />
      </ScreenFrame>

      <ConfirmationSheet confirmation={deleteConfirmation} />
    </>
  );
};

// The list belongs to the space its row was summed in. Once another space is active, or none, it is never shown
// again, even if its own space comes back, and its route leaves the stack wherever the user is.
const StatsTransactionsScreen = ({
  navigation,
  route,
}: StatsStackScreenProps<ScreenNames.STATS_TRANSACTIONS_SCREEN>) => {
  const { filter } = route.params;
  const spaceId = useAppSelector(selectCurrentSpaceId);
  const [isStale, setIsStale] = useState(filter.spaceId !== spaceId);
  if (!isStale && filter.spaceId !== spaceId) setIsStale(true);

  useEffect(() => {
    if (!isStale) return;

    // Not goBack(): from another tab it must take only this route away, without bringing Stats into focus.
    navigation.dispatch((state) => {
      const routes = state.routes.filter(({ key }) => key !== route.key);

      return CommonActions.reset({ ...state, routes, index: routes.length - 1 });
    });
  }, [isStale, navigation, route.key]);

  return isStale ? null : <StatsTransactions filter={filter} onBack={navigation.goBack} />;
};

export default StatsTransactionsScreen;
