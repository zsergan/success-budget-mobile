import type { StyleProp, ViewStyle } from 'react-native';
import { Text, TouchableOpacity, View } from 'react-native';

import useLayout from '@hooks/useLayout';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import Icon from '../Icon/Icon';
import ShimmerBlock from '../ShimmerBlock/ShimmerBlock';
import type { SummaryContent, SummaryPanel } from './summaryContent';

import createStyles from './style';

// Past this many characters the net drops from 40 to 34 pt before it scales down to fit.
const LONG_NET = 12;

interface Props {
  // "September net".
  label: string;
  content: SummaryContent | null;
  // Home's verdict on the month, under the caption; Stats passes none.
  result?: string | null;
  isLoading: boolean;
  loadingLabel: string;
  // Shown with Retry when there is no content and nothing loading.
  error?: { text: string; onRetry: () => void } | null;
  style?: StyleProp<ViewStyle>;
}

// Home's month card and Stats' summary: the net first, as income minus expenses, then the two totals each with its
// change. The caller draws every amount, so its privacy and its money format reach the deltas too.
const SummaryCard = ({ label, content, result, isLoading, loadingLabel, error, style }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { isLargeText } = useLayout();
  const netColor = content
    ? { positive: colors.okText, negative: colors.dangerText, zero: colors.text, empty: colors.muted }[content.netTone]
    : undefined;
  const toneColor = { good: colors.okText, bad: colors.dangerText, neutral: colors.muted };

  const panel = (item: Pick<SummaryPanel, 'label'> & Partial<SummaryPanel>) => (
    <View key={item.label} style={styles.panel}>
      <Text style={styles.panelLabel}>{item.label}</Text>
      {item.amount === undefined ? (
        <ShimmerBlock style={styles.amountPlaceholder} />
      ) : (
        // Side by side a long total shrinks to fit; stacked under large text it wraps instead.
        <Text
          style={styles.amount}
          accessibilityLabel={item.amountLabel}
          {...(!isLargeText && { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 })}
        >
          {item.amount}
        </Text>
      )}
      {item.change && (
        <View style={styles.change} accessible accessibilityLabel={item.change.accessibilityLabel}>
          {item.change.direction && (
            <Icon
              name={item.change.direction === 'up' ? 'trend-up' : 'trend-down'}
              size={12}
              color={toneColor[item.change.tone]}
              strokeWidth={2.6}
            />
          )}
          <Text style={[styles.changeText, { color: toneColor[item.change.tone] }]}>{item.change.text}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={[styles.card, style]}>
      <Text style={styles.label}>{label}</Text>

      {content ? (
        <>
          <Text
            style={[styles.net, content.net.length > LONG_NET && styles.netLong, { color: netColor }]}
            accessibilityLabel={content.netLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {content.net}
          </Text>
          <Text style={styles.caption}>Income − expenses</Text>

          {!!result && <Text style={styles.result}>{result}</Text>}

          <View style={styles.panels} testID="summary-panels">
            {content.panels.map(panel)}
          </View>

          {!!content.footnote && <Text style={styles.footnote}>{content.footnote}</Text>}
        </>
      ) : isLoading ? (
        // The card's own shape with no figures in it: an unknown total is never shown as zero.
        <View style={styles.loading} accessible accessibilityLabel={loadingLabel}>
          <ShimmerBlock style={styles.netPlaceholder} />
          <View style={styles.panels}>{[{ label: 'Income' }, { label: 'Expenses' }].map(panel)}</View>
        </View>
      ) : (
        !!error && (
          <View style={styles.error} accessibilityRole="alert">
            <Text style={styles.errorText}>{error.text}</Text>
            <TouchableOpacity
              style={styles.retry}
              onPress={error.onRetry}
              activeOpacity={0.7}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Retry: ${error.text}`}
            >
              <Icon name="refresh" size={13} color={colors.text} strokeWidth={2.2} />
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )
      )}
    </View>
  );
};

export default SummaryCard;
