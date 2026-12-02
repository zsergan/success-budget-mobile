import { TouchableOpacity, View } from 'react-native';

import { Icon } from '@components';
import { useTheme, useThemedStyles } from '@hooks';

import createStyles from './style';

interface Props {
  isHidden: boolean;
  onToggle: () => void;
}

// Masks every amount on Home; the amounts themselves are masked, so nothing shows through the glass either.
const AmountsToggle = ({ isHidden, onToggle }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);

  return (
    <TouchableOpacity
      style={styles.touch}
      onPress={onToggle}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={isHidden ? 'Show amounts' : 'Hide amounts'}
    >
      <View style={[styles.chip, isHidden && styles.chipActive]}>
        <Icon name={isHidden ? 'eye-off' : 'eye'} size={17} color={colors.text} strokeWidth={1.8} />
      </View>
    </TouchableOpacity>
  );
};

export default AmountsToggle;
