import type { ReactElement } from 'react';
import { useRef } from 'react';
import type { ListRenderItem } from 'react-native';
import { FlatList, Text, View } from 'react-native';

import { Button, Icon, useTabBarInset } from '@components';
import { useLayout, useScreenRefresh, useTheme, useThemedStyles } from '@hooks';
import { scaleSpace } from '@shared/layout';
import theme from '@shared/theme';
import { useAppSelector } from '@redux/hooks';
import { selectProfileId } from '@redux/state/profile/selectors';
import { TransactionType } from '@shared/enums';
import type { StatisticsBreakdown, StatisticsSummary, StatisticsTrend } from '@api/dto';
import type { StatsBlock } from '@hooks/useStatsData';
import type { BreakdownGroup, BreakdownMode, StatsItem } from '@screens/Stats/statsItems';
import BlockError from '../BlockError/BlockError';
import BlockPlaceholder from '../BlockPlaceholder/BlockPlaceholder';
import BreakdownHeader from '../BreakdownHeader/BreakdownHeader';
import BreakdownMore from '../BreakdownMore/BreakdownMore';
import BreakdownRow from '../BreakdownRow/BreakdownRow';
import DonutChart from '../DonutChart/DonutChart';
import StatsSummary from '../StatsSummary/StatsSummary';
import TrendBlock from '../TrendBlock/TrendBlock';

import createStyles, { BREAKDOWN_PLACEHOLDER_HEIGHT } from './style';

type BreakdownEmptyItem = Extract<StatsItem, { kind: 'breakdownEmpty' }>;

const emptyCopy = ({ type, isZeroTotal, canSwitch }: BreakdownEmptyItem) => {
  const isIncome = type === TransactionType.INCOME;
  // Zero-amount transactions still exist, so the title must not claim there are none.
  const title = isZeroTotal
    ? `${isIncome ? 'Income' : 'Expense'} total is zero`
    : `No ${isIncome ? 'income' : 'expenses'} in this period`;
  const text = canSwitch
    ? isIncome
      ? 'Switch to Expense to see where the money went.'
      : 'Switch to Income to see what came in.'
    : isZeroTotal
      ? `${isIncome ? 'Income in this period adds' : 'Expenses in this period add'} up to zero.`
      : `It appears once ${isIncome ? 'income' : 'an expense'} is recorded in this period.`;

  const switchLabel = canSwitch ? (isIncome ? 'Show expenses' : 'Show income') : null;

  return { title, text, switchLabel };
};

interface Props {
  items: StatsItem[];
  summary: StatsBlock<StatisticsSummary>;
  trend: StatsBlock<StatisticsTrend>;
  breakdown: StatsBlock<StatisticsBreakdown>;
  selectedTrendKey: string | null;
  onSelectTrend: (key: string | null) => void;
  onTrendTouch: () => void;
  // "September": names the summary before its figures arrive.
  periodLabel: string;
  isCustom: boolean;
  // Shown in place of the blocks when the period has nothing to chart.
  placeholder: ReactElement | null;
  breakdownType: TransactionType;
  mode: BreakdownMode;
  selectedSegmentKey: string | null;
  onSelectSegment: (key: string | null) => void;
  isOtherExpanded: boolean;
  onToggleFullList: () => void;
  onBreakdownTypeChange: (type: TransactionType) => void;
  onModeChange: (mode: BreakdownMode) => void;
  onToggleOther: () => void;
  onOpenHistory: (group: BreakdownGroup) => void;
  // A pull asks for the figures again; a tap on the tab scrolls up or, at the top, does the same.
  refresh: () => void;
  isRefreshing: boolean;
  // Where the report starts under the fixed glass header it scrolls under.
  contentTop: number;
  // Above the blocks, e.g. a notice that they could not be updated.
  header?: ReactElement;
}

const StatsList = ({
  items,
  summary,
  trend,
  breakdown,
  selectedTrendKey,
  onSelectTrend,
  onTrendTouch,
  periodLabel,
  isCustom,
  placeholder,
  breakdownType,
  mode,
  selectedSegmentKey,
  onSelectSegment,
  isOtherExpanded,
  onToggleFullList,
  onBreakdownTypeChange,
  onModeChange,
  onToggleOther,
  onOpenHistory,
  refresh,
  isRefreshing,
  contentTop,
  header,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const layout = useLayout();
  const { obstruction } = useTabBarInset();
  const selfId = useAppSelector(selectProfileId);
  const listRef = useRef<FlatList<StatsItem>>(null);
  const screenRefresh = useScreenRefresh({
    scrollRef: listRef,
    refresh,
    isBusy: isRefreshing,
    progressViewOffset: contentTop,
  });
  const rowPress = (group: BreakdownGroup) => {
    if (group.kind === 'other') return onToggleOther;
    return () => onOpenHistory(group);
  };

  const renderItem: ListRenderItem<StatsItem> = ({ item }) => {
    switch (item.kind) {
      case 'summary':
        return <StatsSummary block={summary} periodLabel={periodLabel} isCustom={isCustom} />;
      case 'trend':
        return (
          <TrendBlock
            block={trend}
            selectedKey={selectedTrendKey}
            onSelect={onSelectTrend}
            onTouchInside={onTrendTouch}
          />
        );
      case 'breakdownHeader':
        return (
          <BreakdownHeader
            type={breakdownType}
            mode={mode}
            onTypeChange={onBreakdownTypeChange}
            onModeChange={onModeChange}
          />
        );
      case 'breakdownStatus':
        return breakdown.hasError ? (
          <BlockError title="Couldn’t load the breakdown" onRetry={breakdown.retry} style={styles.breakdownError} />
        ) : (
          <BlockPlaceholder height={BREAKDOWN_PLACEHOLDER_HEIGHT} />
        );
      case 'breakdownEmpty': {
        const copy = emptyCopy(item);

        return (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Icon name="pie" size={20} color={colors.muted} strokeWidth={1.8} />
            </View>

            <Text style={styles.emptyTitle}>{copy.title}</Text>
            <Text style={styles.emptyText}>{copy.text}</Text>

            {copy.switchLabel && (
              <Button
                title={copy.switchLabel}
                variant="tertiary"
                onPress={() =>
                  onBreakdownTypeChange(
                    item.type === TransactionType.INCOME ? TransactionType.EXPENSE : TransactionType.INCOME,
                  )
                }
                style={styles.emptyAction}
              />
            )}
          </View>
        );
      }
      case 'donut':
        return (
          <View style={styles.cardTop}>
            <DonutChart
              groups={item.groups}
              totalAmount={item.totalAmount}
              sourceCount={item.sourceCount}
              currency={item.currency}
              type={item.type}
              mode={mode}
              periodLabel={periodLabel}
              selfId={selfId}
              selectedKey={selectedSegmentKey}
              onSelect={onSelectSegment}
            />
          </View>
        );
      case 'row': {
        const isSelected = !item.isChild && item.group.key === selectedSegmentKey;

        return (
          <View style={[styles.cardMiddle, item.isLast && styles.cardBottom]}>
            <BreakdownRow
              group={item.group}
              currency={item.currency}
              selfId={selfId}
              isChild={item.isChild}
              isFirst={item.isFirst}
              isOtherExpanded={isOtherExpanded}
              isSelected={isSelected}
              isDimmed={selectedSegmentKey !== null && !isSelected}
              onPress={rowPress(item.group)}
            />
          </View>
        );
      }
      case 'more':
        return (
          <View style={[styles.cardMiddle, styles.cardBottom]}>
            <BreakdownMore
              isFull={item.isFull}
              hiddenCount={item.hiddenCount}
              hidesOther={item.hidesOther}
              onPress={onToggleFullList}
            />
          </View>
        );
    }
  };

  return (
    <FlatList
      ref={listRef}
      testID="stats-report"
      {...screenRefresh}
      style={styles.list}
      contentContainerStyle={[
        styles.content,
        { paddingTop: contentTop },
        obstruction > 0 && { paddingBottom: obstruction + scaleSpace(theme.spacing.xxl, layout) },
      ]}
      data={items}
      keyExtractor={(item) => item.key}
      renderItem={renderItem}
      extraData={[
        breakdownType,
        isOtherExpanded,
        summary,
        trend,
        breakdown,
        selectedTrendKey,
        selectedSegmentKey,
        periodLabel,
        isCustom,
      ]}
      ListHeaderComponent={header}
      ListEmptyComponent={placeholder}
      showsVerticalScrollIndicator={false}
      scrollIndicatorInsets={{ top: contentTop }}
    />
  );
};

export default StatsList;
