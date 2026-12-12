import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, Text, View } from 'react-native';

import FocusRing from '@components/FocusRing/FocusRing';
import Icon from '@components/Icon/Icon';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { IconType } from '@shared/types';

import type { SegmentedSize } from './style';
import { createCompactStyles, createRegularStyles, ICON_SIZE, THUMB_RADIUS } from './style';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconType;
  // The selected option's icon colour, e.g. a transaction type's; the label stays neutral.
  iconColor?: string;
  count?: number;
}

interface Props<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: SegmentedSize;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

// One mutually exclusive mode of the same content: a track with the selected option on an elevated thumb.
const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  size = 'regular',
  disabled = false,
  accessibilityLabel,
  style,
}: Props<T>) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(size === 'compact' ? createCompactStyles : createRegularStyles);
  const [focused, setFocused] = useState<T | null>(null);

  return (
    <View
      style={[styles.track, disabled && { opacity: 0.4 }, style]}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const isSelected = option.value === value;

        return (
          <Pressable
            key={option.value}
            style={({ pressed }) => [styles.segment, isSelected ? styles.selected : pressed && styles.pressed]}
            onPress={() => onChange(option.value)}
            onFocus={() => setFocused(option.value)}
            onBlur={() => setFocused((current) => (current === option.value ? null : current))}
            disabled={disabled}
            focusable={!disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected, disabled }}
          >
            {({ pressed }) => {
              const isActive = isSelected || pressed;

              return (
                <>
                  {option.icon && (
                    <Icon
                      name={option.icon}
                      size={ICON_SIZE[size]}
                      color={isSelected ? (option.iconColor ?? colors.text) : isActive ? colors.text : colors.muted}
                      strokeWidth={2.3}
                    />
                  )}

                  <Text style={[styles.label, isActive && styles.labelActive]}>{option.label}</Text>

                  {option.count !== undefined && <Text style={styles.count}>{option.count}</Text>}

                  {focused === option.value && !disabled && <FocusRing radius={THUMB_RADIUS[size]} />}
                </>
              );
            }}
          </Pressable>
        );
      })}
    </View>
  );
};

export default SegmentedControl;
