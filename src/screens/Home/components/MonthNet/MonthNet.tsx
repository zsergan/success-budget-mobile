import { Text, TouchableOpacity, View } from 'react-native';

import type { StatisticsSummary } from '@api/dto';
import { Icon, ShimmerBlock } from '@components';
import { useTheme, useThemedStyles } from '@hooks';
import { homeMoney, homeNet } from '@screens/Home/homeFigures';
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

// The month's income minus its expenses, from the server's totals of the whole month. A month with no transactions
// has no verdict: its zero is not a balance.
const MonthNet = ({ monthName, summary, isLoading, hasError, currencyCode, isHidden, onRetry }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const net = summary ? toCents(summary.net) : 0;
  const isEmpty = summary?.transactions_count === 0;
  const tone = isEmpty ? colors.muted : net > 0 ? colors.okText : net < 0 ? colors.dangerText : colors.text;
  const badge = net > 0 ? 'Surplus' : net < 0 ? 'Deficit' : 'Balanced';

  const totals = (income: string | null, expense: string | null) => (
    <View style={styles.split}>
      <View style={styles.part}>
        <View style={styles.partLabelRow}>
          <Icon name="income" size={12} color={colors.ok} strokeWidth={2.3} />
          <Text style={styles.partLabel}>Income</Text>
        </View>
        {income === null ? (
          <ShimmerBlock style={styles.partValuePlaceholder} />
        ) : (
          <Text style={styles.partValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {income}
          </Text>
        )}
      </View>

      <View style={styles.part}>
        <View style={styles.partLabelRow}>
          <Icon name="expense" size={12} color={colors.danger} strokeWidth={2.3} />
          <Text style={styles.partLabel}>Expenses</Text>
        </View>
        {expense === null ? (
          <ShimmerBlock style={styles.partValuePlaceholder} />
        ) : (
          <Text style={styles.partValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {expense}
          </Text>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.card}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{`${monthName} net`}</Text>

        {summary && !isEmpty && (
          <View style={[styles.badge, net > 0 ? styles.badgeOk : net < 0 ? styles.badgeDanger : styles.badgeNeutral]}>
            <Text style={[styles.badgeText, { color: net === 0 ? colors.muted : tone }]}>{badge}</Text>
          </View>
        )}
      </View>

      {summary ? (
        <>
          <Text style={[styles.net, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {homeNet(summary.net, currencyCode, isHidden)}
          </Text>

          {totals(
            homeMoney(summary.income.amount, currencyCode, isHidden),
            homeMoney(summary.expense.amount, currencyCode, isHidden),
          )}
        </>
      ) : isLoading ? (
        // The card's own shape with no figures in it: an unknown total is never shown as zero.
        <View style={styles.loading} accessible accessibilityLabel="Loading the month">
          <ShimmerBlock style={styles.netPlaceholder} />
          {totals(null, null)}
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
