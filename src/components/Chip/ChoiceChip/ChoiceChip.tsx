import type { ReactNode } from 'react';
import { useState } from 'react';
import type { AccessibilityRole, StyleProp, ViewStyle } from 'react-native';
import { Pressable, Text, View } from 'react-native';

import FocusRing from '@components/FocusRing/FocusRing';
import Icon from '@components/Icon/Icon';
import InverseTheme from '@components/ThemeProvider/InverseTheme';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { IconType } from '@shared/types';
import { ICON_SIZE, ROUND } from '../metrics';

import createStyles, { PILL_BORDER } from './style';

interface Props {
  label: string;
  isSelected: boolean;
  onPress: () => void;
  // In a glass header the default chip takes the glass tint instead of an outline.
  isOnGlass?: boolean;
  // A pushed header's trailing chip keeps its size whatever the text size.
  isFixedSize?: boolean;
  icon?: IconType;
  // An avatar or a second line makes the chip a 40-pt pill.
  avatar?: ReactNode;
  detail?: string;
  // Someone who left the space or was deleted.
  isDashed?: boolean;
  disabled?: boolean;
  accessibilityRole?: Extract<AccessibilityRole, 'radio' | 'button'>;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

// A preset, grouping or quick pick; selected is a solid text fill, never amber or a transaction type's colour.
const ChoiceChip = ({
  label,
  isSelected,
  onPress,
  isOnGlass = false,
  isFixedSize = false,
  icon,
  avatar,
  detail,
  isDashed = false,
  disabled = false,
  accessibilityRole = 'radio',
  accessibilityLabel,
  style,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const [isFocused, setFocused] = useState(false);
  const isTall = !!avatar || !!detail;
  const labelColor = isSelected ? colors.bg : isOnGlass ? colors.text : colors.muted;

  return (
    <Pressable
      style={[styles.target, disabled && { opacity: 0.4 }, style]}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      disabled={disabled}
      focusable={!disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSelected, disabled }}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.pill,
            isOnGlass && styles.pillGlass,
            isFixedSize && styles.pillFixed,
            isTall && styles.pillTall,
            isDashed && styles.dashed,
            pressed && !isSelected && styles.pressed,
            isSelected && styles.selected,
          ]}
        >
          {icon && <Icon name={icon} size={ICON_SIZE} color={labelColor} strokeWidth={2.2} />}
          {avatar && (isSelected ? <InverseTheme>{avatar}</InverseTheme> : avatar)}

          <View style={styles.texts}>
            <Text
              style={[
                styles.label,
                isOnGlass && styles.labelGlass,
                isFixedSize && styles.labelFixed,
                isSelected && styles.labelSelected,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>

            {detail && (
              <Text style={[styles.detail, isSelected && styles.detailSelected]} numberOfLines={1}>
                {detail}
              </Text>
            )}
          </View>

          {isFocused && !disabled && <FocusRing radius={ROUND} inset={-PILL_BORDER} />}
        </View>
      )}
    </Pressable>
  );
};

export default ChoiceChip;
