import { View } from 'react-native';

import { ShimmerBlock } from '@components';
import { useThemedStyles } from '@hooks';
import { createBreakdownStyles } from '@screens/Home/components/TopSpending/style';

interface Props {
  variant: 'category' | 'assignment';
  // What a screen reader hears in place of the rows.
  accessibilityLabel: string;
}

const NAME_WIDTHS = ['46%', '34%', '40%'] as const;

// A breakdown card's rows before its month has loaded, in their final geometry.
const BreakdownSkeleton = ({ variant, accessibilityLabel }: Props) => {
  const styles = useThemedStyles(createBreakdownStyles);
  const isAssignment = variant === 'assignment';

  return (
    <View
      style={[styles.card, isAssignment && styles.cardAssignment]}
      accessible
      accessibilityLabel={accessibilityLabel}
    >
      {NAME_WIDTHS.map((width, index) => (
        <View key={width} style={[styles.row, isAssignment && styles.rowAssignment, index > 0 && styles.rowSeparated]}>
          <ShimmerBlock style={isAssignment ? styles.avatarPlaceholder : styles.iconPlaceholder} />

          <View style={[styles.body, isAssignment && styles.bodyAssignment]}>
            <View style={styles.line}>
              <ShimmerBlock style={[styles.namePlaceholder, { width }]} />
              <ShimmerBlock style={styles.amountPlaceholder} />
            </View>

            <ShimmerBlock style={[styles.track, isAssignment && styles.trackThin]} />
          </View>
        </View>
      ))}
    </View>
  );
};

export default BreakdownSkeleton;
