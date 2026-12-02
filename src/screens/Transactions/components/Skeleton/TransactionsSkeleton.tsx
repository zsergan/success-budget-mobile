import type { DimensionValue } from 'react-native';
import { View } from 'react-native';

import { ShimmerBlock } from '@components';
import { useThemedStyles } from '@hooks';

import createStyles from './style';

const SHIMMER_ROWS: { category: DimensionValue; meta: DimensionValue }[] = [
  { category: '58%', meta: '38%' },
  { category: '44%', meta: '30%' },
  { category: '62%', meta: '34%' },
];

const ShimmerGroup = () => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.group}>
      <View style={styles.groupHeader}>
        <ShimmerBlock style={styles.groupLabel} />
        <ShimmerBlock style={styles.groupTotal} />
      </View>

      {SHIMMER_ROWS.map((row) => (
        <View key={`${row.category}-${row.meta}`} style={styles.row}>
          <ShimmerBlock style={styles.iconBox} />

          <View style={styles.textColumn}>
            <ShimmerBlock style={[styles.textLine, { width: row.category }]} />
            <ShimmerBlock style={[styles.textLineSmall, { width: row.meta }]} />
          </View>

          <ShimmerBlock style={styles.amount} />
        </View>
      ))}
    </View>
  );
};

const TransactionsSkeleton = () => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.root}>
      <ShimmerGroup />
      <ShimmerGroup />
    </View>
  );
};

export default TransactionsSkeleton;
