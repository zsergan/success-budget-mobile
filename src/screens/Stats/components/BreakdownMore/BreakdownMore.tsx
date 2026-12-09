import { Pressable, Text } from 'react-native';

import { Icon } from '@components';
import { useTheme, useThemedStyles } from '@hooks';

import createStyles from './style';

interface Props {
  isFull: boolean;
  hiddenCount: number;
  hidesOther: boolean;
  onPress: () => void;
}

// Opens the rest of the category rows in place, and folds them back; never called Other, which is a group of its own.
const BreakdownMore = ({ isFull, hiddenCount, hidesOther, onPress }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const more = `${hiddenCount} more${hidesOther ? ', including Other' : ''}`;

  return (
    <Pressable
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={isFull ? 'Show fewer categories' : `Show all categories, ${more}`}
      accessibilityState={{ expanded: isFull }}
    >
      <Text style={styles.label}>{isFull ? 'Show fewer' : 'Show all categories'}</Text>
      <Text style={styles.more}>{isFull ? '' : more}</Text>
      <Icon name={isFull ? 'chevron-up' : 'chevron-down'} size={13} color={colors.muted} strokeWidth={2} />
    </Pressable>
  );
};

export default BreakdownMore;
