import { Text, TouchableOpacity, View } from 'react-native';

import type { StatisticsSummary } from '@api/dto';
import { ShimmerBlock } from '@components';
import { useTheme, useThemedStyles } from '@hooks';
import type { HomeChange } from '@screens/Home/homeFigures';
import { homeChange, homeMoney, homeNet, homeResultLine } from '@screens/Home/homeFigures';
import { toCents } from '@shared/utils';

import createStyles from './style';

interface Props {
  // "October".
  monthName: string;
  summary: StatisticsSummary | undefined;
  isLoading: boolean;
  hasError: boolean;
  currencyCode?: string;
  isHidden: boolean;
  onRetry: () => void;
}

// The month's income minus its expenses, from the server's totals of the whole month, each total against the month
// before. A month with no transactions has no verdict: its zero is not a balance.
const MonthNet = ({ monthName, summary, isLoading, hasError, currencyCode, isHidden, onRetry }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const net = summary ? toCents(summary.net) : 0;
  const isEmpty = summary?.transactions_count === 0;
  const tone = isEmpty ? colors.muted : net > 0 ? colors.okText : net < 0 ? colors.dangerText : colors.text;
  const result = summary ? homeResultLine(summary, currencyCode, isHidden) : null;
  const chipStyle = { good: styles.chipGood, bad: styles.chipBad, neutral: styles.chipNeutral };
  const chipTextStyle = { good: styles.chipTextGood, bad: styles.chipTextBad, neutral: styles.chipTextNeutral };

  const part = (label: string, amount: string | null, change: HomeChange | null) => (
    <View style={styles.part}>
      <Text style={styles.partLabel}>{label}</Text>
      {amount === null ? (
        <ShimmerBlock style={styles.partValuePlaceholder} />
      ) : (
        <Text style={styles.partValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {amount}
        </Text>
      )}
      {change && (
        <View style={styles.changeRow}>
          <View style={[styles.chip, chipStyle[change.tone]]}>
            <Text style={[styles.chipText, chipTextStyle[change.tone]]}>{change.text}</Text>
          </View>
          <Text style={styles.changeLabel}>{change.label}</Text>
        </View>
      )}
    </View>
  );

  const totals = (data: StatisticsSummary | null) => (
    <View style={styles.split}>
      {part(
        'Income',
        data && homeMoney(data.income.amount, currencyCode, isHidden),
        data && homeChange(data, 'income'),
      )}
      {part(
        'Expenses',
        data && homeMoney(data.expense.amount, currencyCode, isHidden),
        data && homeChange(data, 'expense'),
      )}
    </View>
  );

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{`${monthName} net`}</Text>

      {summary ? (
        <>
          <Text style={[styles.net, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {homeNet(summary.net, currencyCode, isHidden)}
          </Text>

          {result && <Text style={styles.result}>{result}</Text>}

          {totals(summary)}
        </>
      ) : isLoading ? (
        // The card's own shape with no figures in it: an unknown total is never shown as zero.
        <View style={styles.loading} accessible accessibilityLabel="Loading the month">
          <ShimmerBlock style={styles.netPlaceholder} />
          {totals(null)}
        </View>
      ) : (
        hasError && (
          <View style={styles.placeholder}>
            <Text style={styles.error}>Couldn’t load this month’s totals.</Text>
            <TouchableOpacity onPress={onRetry} hitSlop={8} accessibilityRole="button">
              <Text style={styles.retry}>Retry</Text>
            </TouchableOpacity>
          </View>
        )
      )}
    </View>
  );
};

export default MonthNet;
