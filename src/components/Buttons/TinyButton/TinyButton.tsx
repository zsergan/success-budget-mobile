import type { GestureResponderEvent, Insets, StyleProp, ViewStyle } from 'react-native';
import { TouchableOpacity, Text, View } from 'react-native';

import type { IconType } from '@shared/types';
import Icon from '@components/Icon/Icon';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

// A link's label is shorter than a touch target; the slop brings it to 44 pt without spacing out its section header.
const LINK_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 8 };

const iconSize = {
  sm: 13,
  md: 14,
  lg: 16,
};

export interface TinyButtonProps {
  onPress?: () => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  size?: 'sm' | 'md' | 'lg';
  /**
   * 'filled' (default) is the track-colored chip; 'plain' is bare muted icon/text, no box; 'link' is a section
   * header's link: its title and a chevron in the text colour, e.g. "See all ›".
   */
  variant?: 'filled' | 'plain' | 'link';
  title?: string;
  icon?: IconType;
  /** Set false to render the icon bare, without its circular background — for a bare icon such as a header Back. */
  iconWrap?: boolean;
  strokeWidth?: number;
  color?: string;
  circleColor?: string;
  showCircle?: boolean;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  // Brings a small button to a 44-pt target without spacing it out; a link has its own.
  hitSlop?: Insets;
  style?: StyleProp<ViewStyle>;
}

const TinyButton = ({
  onPress,
  onLongPress,
  size = 'sm',
  variant = 'filled',
  title,
  icon,
  iconWrap = true,
  strokeWidth,
  color,
  circleColor,
  showCircle,
  disabled,
  selected,
  accessibilityLabel,
  hitSlop,
  style,
}: TinyButtonProps) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);

  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.5}
      hitSlop={hitSlop ?? (variant === 'link' ? LINK_HIT_SLOP : undefined)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View
        style={[
          styles.button,
          variant === 'filled' && [styles.filledButton, styles[`${size}Button`]],
          variant === 'filled' && selected && styles.selected,
          disabled && styles.disabled,
          style,
        ]}
      >
        {(icon || showCircle) &&
          (iconWrap ? (
            <View style={[styles.circle, styles[`${size}Circle`], { backgroundColor: circleColor || colors.elevated }]}>
              {icon && <Icon name={icon} size={iconSize[size]} color={color} strokeWidth={strokeWidth} />}
            </View>
          ) : (
            icon && <Icon name={icon} size={iconSize[size]} color={color} strokeWidth={strokeWidth} />
          ))}

        {title && (
          <Text
            style={[
              styles[`${size}Title`],
              variant === 'plain' && styles.plainTitle,
              variant === 'link' && styles.linkTitle,
            ]}
          >
            {title}
          </Text>
        )}

        {variant === 'link' && <Icon name="chevron-right" size={14} color={colors.text} strokeWidth={2.2} />}
      </View>
    </TouchableOpacity>
  );
};

export default TinyButton;
