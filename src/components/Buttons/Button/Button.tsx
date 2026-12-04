import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';

import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { ThemeColors } from '@shared/theme';

import createStyles from './style';

// `dangerText`: a destructive choice beside the main one, as text without a fill.
type Variant = 'primary' | 'secondary' | 'outline' | 'tertiary' | 'danger' | 'dangerText';

const spinnerColor = (variant: Variant, colors: ThemeColors) =>
  ({
    primary: colors.onAccent,
    secondary: colors.onSecondary,
    outline: colors.text,
    tertiary: colors.text,
    danger: colors.onDanger,
    dangerText: colors.danger,
  })[variant];

interface Props {
  title?: string;
  icon?: ReactNode;
  variant?: Variant;
  // 'lg' is the auth screens' button: taller, rounder and bold.
  size?: 'md' | 'lg';
  onPress: () => void;
  withShadow?: boolean;
  disabled?: boolean;
  // Keeps the button's colours and shows a spinner in place of its content; presses are ignored meanwhile.
  isLoading?: boolean;
  // Shown beside the spinner while loading, for a wait the user should be able to read.
  busyTitle?: string;
  style?: StyleProp<ViewStyle>;
}

const Button = ({
  title,
  icon,
  variant = 'primary',
  size = 'md',
  onPress,
  withShadow,
  disabled,
  isLoading = false,
  busyTitle,
  style,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const shownTitle = isLoading ? busyTitle : title;
  const isPrimaryDisabled = disabled && variant === 'primary';
  const isLarge = size === 'lg';
  // A large primary button glows in its own colour instead of the card shadow, and only while it can be pressed.
  const largePrimaryShadow = isPrimaryDisabled ? undefined : styles.accentGlow;
  const shadowStyle = isLarge && variant === 'primary' ? largePrimaryShadow : styles.withShadow;

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.button,
        styles[`${variant}Button`],
        isLarge && styles.largeButton,
        withShadow && shadowStyle,
        disabled && (isPrimaryDisabled ? styles.primaryButtonDisabled : styles.disabled),
        style,
      ]}
      disabled={disabled || isLoading}
      activeOpacity={0.8}
      accessibilityRole="button"
      // The spinner replaces the title, so the title names the button meanwhile.
      accessibilityLabel={isLoading ? (busyTitle ?? title) : undefined}
      accessibilityState={{ disabled: !!disabled || isLoading, busy: isLoading }}
    >
      {isLoading && <ActivityIndicator color={spinnerColor(variant, colors)} />}

      {!isLoading && icon}

      {shownTitle && (
        <Text
          style={[
            styles.buttonText,
            styles[`${variant}ButtonText`],
            isLarge && styles.largeButtonText,
            isPrimaryDisabled && styles.primaryButtonTextDisabled,
            isLoading && styles.busyText,
          ]}
        >
          {shownTitle}
        </Text>
      )}
    </TouchableOpacity>
  );
};

export default Button;
