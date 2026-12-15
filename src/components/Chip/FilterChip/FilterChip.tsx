import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import FocusRing from '@components/FocusRing/FocusRing';
import Icon from '@components/Icon/Icon';
import InverseTheme from '@components/ThemeProvider/InverseTheme';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { IconType } from '@shared/types';
import { ICON_SIZE, ROUND } from '../metrics';

import createStyles, { CLEAR_RING_INSET, FILL_INSET, LEADING_ICON_SIZE } from './style';

type Action = 'body' | 'clear';

interface Props {
  label: string;
  // A filter that narrows the list: solid text fill, and × when it can be cleared here.
  isActive: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  onClear?: () => void;
  clearAccessibilityLabel?: string;
  leading?: ReactNode;
  // What the chip stands for when its label is a name rather than a value (History's Filters).
  icon?: IconType;
  // How many filters it holds; shown in a badge from 1.
  count?: number;
  // In a glass header the default chip takes the glass tint instead of the track.
  isOnGlass?: boolean;
  // A chip that opens a menu: a text-colour ring while the menu is open (Foundation → 3 · Menu).
  isOpen?: boolean;
  // A pushed header's trailing chip keeps its size whatever the text size.
  isFixedSize?: boolean;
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
  icon,
  count = 0,
  isOnGlass = false,
  isOpen,
  isFixedSize = false,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const [isPressed, setPressed] = useState(false);
  const [focused, setFocused] = useState<Action | null>(null);
  const blur = (action: Action) => setFocused((current) => (current === action ? null : current));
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
          isOpen && styles.fillOpen,
        ]}
        pointerEvents="none"
      />

      <Pressable
        style={[styles.body, canClear && styles.bodyClearable]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onFocus={() => setFocused('body')}
        onBlur={() => blur('body')}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={isOpen === undefined ? undefined : { expanded: isOpen }}
      >
        {leading && <View style={styles.leading}>{isActive ? <InverseTheme>{leading}</InverseTheme> : leading}</View>}

        {icon && <Icon name={icon} size={LEADING_ICON_SIZE} color={fg} strokeWidth={1.9} />}

        <Text
          style={[
            styles.label,
            isOnGlass && styles.labelGlass,
            isFixedSize && styles.labelFixed,
            isActive && styles.labelActive,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>

        {count > 0 && (
          <View style={[styles.count, isActive && styles.countActive]} testID="filter-chip-count">
            <Text
              style={[
                styles.countLabel,
                isOnGlass && styles.countLabelGlass,
                isFixedSize && styles.countLabelFixed,
                isActive && styles.countLabelActive,
              ]}
            >
              {count}
            </Text>
          </View>
        )}

        {!canClear && <Icon name="chevron-down" size={ICON_SIZE} color={fg} strokeWidth={2.2} />}
      </Pressable>

      {canClear && (
        <Pressable
          style={styles.clear}
          onPress={onClear}
          onFocus={() => setFocused('clear')}
          onBlur={() => blur('clear')}
          accessibilityRole="button"
          accessibilityLabel={clearAccessibilityLabel ?? `Remove the ${label} filter`}
        >
          <Icon name="close" size={ICON_SIZE} color={fg} strokeWidth={2.2} />

          {focused === 'clear' && <FocusRing radius={ROUND} inset={CLEAR_RING_INSET} />}
        </Pressable>
      )}

      {focused === 'body' && (
        <FocusRing radius={ROUND} inset={{ top: FILL_INSET, right: 0, bottom: FILL_INSET, left: 0 }} />
      )}
    </View>
  );
};

export default FilterChip;
