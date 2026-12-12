import { View } from 'react-native';

import { ShimmerBlock } from '@components';
import { useThemedStyles } from '@hooks';

import createStyles from './style';

// A day card of this many rows: 62 pt each, hairlines between them, 4 pt inside its top and bottom and its border.
const cardHeight = (rows: number) => rows * 62 + (rows - 1) + 2 * 4 + 2;

const DAY_ROWS = [2, 3];

const TransactionsSkeleton = () => {
  const styles = useThemedStyles(createStyles);

  return (
    <View testID="transactions-skeleton">
      {DAY_ROWS.map((rows) => (
        <View key={rows}>
          <View style={styles.header}>
            <ShimmerBlock style={styles.headerBar} />
          </View>

          <ShimmerBlock style={[styles.card, { height: cardHeight(rows) }]} />
        </View>
      ))}
    </View>
  );
};

export default TransactionsSkeleton;
