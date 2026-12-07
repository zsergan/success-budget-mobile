import { Pressable, Text, TouchableOpacity, View } from 'react-native';

import type { StatisticsBreakdown } from '@api/dto';
import { toMobileIcon } from '@api/models';
import { CategoryIconBox, SectionTitle, TinyButton } from '@components';
import { useCategoryAppearance, useThemedStyles } from '@hooks';
import BreakdownSkeleton from '@screens/Home/components/BreakdownSkeleton/BreakdownSkeleton';
import { HOME_TOP_CATEGORIES, homeMoney } from '@screens/Home/homeFigures';

import createStyles from './style';

interface Props {
  // The month's expense breakdown; the same cycle as the totals above it.
  breakdown: StatisticsBreakdown | undefined;
  isLoading: boolean;
  hasError: boolean;
  currencyCode?: string;
  isHidden: boolean;
  onSeeBreakdown: () => void;
  onRetry: () => void;
}

// The month's largest expense categories; the whole breakdown is in Stats, behind the link and the card itself.
const TopSpending = ({ breakdown, isLoading, hasError, currencyCode, isHidden, onSeeBreakdown, onRetry }: Props) => {
  const appearanceOf = useCategoryAppearance();
  const styles = useThemedStyles(createStyles);
  const rows = breakdown?.by_category.primary_items.slice(0, HOME_TOP_CATEGORIES) ?? [];
  const max = Math.max(...rows.map(({ amount }) => Number(amount)), 0);

  return (
    <>
      <SectionTitle
        style={styles.title}
        title="Top spending"
        button={
          rows.length > 0 && (
            <TinyButton
              title="See all"
              variant="link"
              accessibilityLabel="Top spending: see all"
              onPress={onSeeBreakdown}
            />
          )
        }
      />

      {breakdown ? (
        rows.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardEmpty}>No expenses this month.</Text>
          </View>
        ) : (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            onPress={onSeeBreakdown}
            accessibilityRole="button"
            accessibilityLabel={`Top spending: ${rows
              .map((row) => `${row.name}, ${homeMoney(row.amount, currencyCode, isHidden)}`)
              .join('; ')}. Open the breakdown`}
          >
            {rows.map((row, index) => (
              <View key={row.key} style={[styles.row, index > 0 && styles.rowSeparated]}>
                <CategoryIconBox icon={toMobileIcon(row.icon)} color={row.color} size={34} />

                <View style={styles.body}>
                  <View style={styles.line}>
                    <Text style={styles.name} numberOfLines={1}>
                      {row.name}
                    </Text>
                    <Text style={styles.amount}>{homeMoney(row.amount, currencyCode, isHidden)}</Text>
                  </View>

                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${max > 0 ? (Number(row.amount) / max) * 100 : 0}%`,
                          backgroundColor: appearanceOf(row.color).stroke,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            ))}
          </Pressable>
        )
      ) : isLoading ? (
        <BreakdownSkeleton variant="category" accessibilityLabel="Loading top spending" />
      ) : (
        hasError && (
          <View style={styles.placeholder}>
            <Text style={styles.empty}>Couldn’t load the breakdown.</Text>
            <TouchableOpacity onPress={onRetry} hitSlop={8} accessibilityRole="button">
              <Text style={styles.retry}>Retry</Text>
            </TouchableOpacity>
          </View>
        )
      )}
    </>
  );
};

export default TopSpending;
