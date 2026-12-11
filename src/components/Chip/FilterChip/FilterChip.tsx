import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import Icon from '@components/Icon/Icon';
import InverseTheme from '@components/ThemeProvider/InverseTheme';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import { ICON_SIZE } from '../metrics';

import createStyles from './style';

interface Props {
  label: string;
  // A filter that narrows the list: solid text fill, and × when it can be cleared here.
  isActive: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  onClear?: () => void;
  clearAccessibilityLabel?: string;
  leading?: ReactNode;
  // In a glass header the default chip takes the glass tint instead of the track.
  isOnGlass?: boolean;
}

// A list filter: the value with a chevron that opens its choices; an active one is cleared with ×.
const FilterChip = ({
  label,
  isActive,
  onPress,
  accessibilityLabel,
  onClear,
  clearAccessibilityLabel,
  leading,
  isOnGlass = false,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const [isPressed, setPressed] = useState(false);
  const fg = isActive ? colors.bg : colors.text;
  const canClear = isActive && !!onClear;

  return (
    <View style={styles.chip}>
      <View
        style={[
          styles.fill,
          isOnGlass && styles.fillGlass,
          isPressed && !isActive && styles.fillPressed,
          isActive && styles.fillActive,
        ]}
        pointerEvents="none"
      />

      <Pressable
        style={[styles.body, canClear && styles.bodyClearable]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {leading && <View style={styles.leading}>{isActive ? <InverseTheme>{leading}</InverseTheme> : leading}</View>}

        <Text style={[styles.label, isOnGlass && styles.labelGlass, isActive && styles.labelActive]} numberOfLines={1}>
          {label}
        </Text>

        {!canClear && <Icon name="chevron-down" size={ICON_SIZE} color={fg} strokeWidth={2.2} />}
      </Pressable>

      {canClear && (
        <Pressable
          style={styles.clear}
          onPress={onClear}
          accessibilityRole="button"
          accessibilityLabel={clearAccessibilityLabel ?? `Remove the ${label} filter`}
        >
          <Icon name="close" size={ICON_SIZE} color={fg} strokeWidth={2.2} />
        </Pressable>
      )}
    </View>
  );
};

export default FilterChip;
