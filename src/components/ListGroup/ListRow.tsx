import type { ReactNode } from 'react';
import type { AccessibilityRole } from 'react-native';
import { Text, TouchableOpacity, View } from 'react-native';

import Icon from '@components/Icon/Icon';
import useLayout from '@hooks/useLayout';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import { AppColor } from '@shared/enums';
import type { IconType } from '@shared/types';

import createStyles from './style';

export interface ListRowProps {
  // An icon in a rounded box, or the person's initial in the account's tint.
  icon?: IconType;
  initial?: string;
  // `accent`: the amber box of the account and its space; `danger` follows `danger`.
  iconTone?: 'neutral' | 'accent';
  // The larger box of the account's own row.
  isProminent?: boolean;
  // A node of its own in place of the box, e.g. an avatar.
  leading?: ReactNode;
  label: string;
  sub?: string | null;
  // An email address in `sub` stays on one line and loses its middle, so its start and domain both show.
  isSubAddress?: boolean;
  value?: string | null;
  valueTone?: 'text' | 'muted';
  danger?: boolean;
  // A mark after the value, e.g. a check for a selected option.
  trailing?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  // The chevron of a row that opens something; on by default for a pressable row.
  chevron?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  // Long values wrap instead of shortening, e.g. an address or a date with its time zone.
  wrap?: boolean;
}

const initialOf = (text: string) => [...text.trim()][0]?.toUpperCase() ?? '?';

const ListRow = ({
  icon,
  initial,
  iconTone = 'neutral',
  isProminent,
  leading,
  label,
  sub,
  isSubAddress = false,
  value,
  valueTone = 'text',
  danger,
  trailing,
  selected,
  disabled,
  onPress,
  chevron = !!onPress,
  accessibilityLabel,
  accessibilityRole,
  wrap,
}: ListRowProps) => {
  const { colors, categories } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const tint = categories[AppColor.AMBER];
  const lines = wrap ? undefined : 1;
  // At accessibility sizes the value moves under the label, so neither is squeezed into a few letters.
  const isValueStacked = useLayout().isAccessibilityText;
  const valueText = !!value && (
    <Text
      style={[styles.value, isValueStacked && styles.valueStacked, valueTone === 'muted' && styles.valueMuted]}
      numberOfLines={isValueStacked ? undefined : lines}
    >
      {value}
    </Text>
  );

  const content = (
    <>
      {leading ??
        (initial !== undefined ? (
          <View style={[styles.iconBox, isProminent && styles.iconBoxProminent, { backgroundColor: tint.tint }]}>
            <Text
              style={[styles.initial, isProminent && styles.initialProminent, { color: tint.stroke }]}
              allowFontScaling={false}
            >
              {initialOf(initial)}
            </Text>
          </View>
        ) : (
          icon && (
            <View
              style={[
                styles.iconBox,
                iconTone === 'accent' && { backgroundColor: tint.tint },
                danger && styles.iconBoxDanger,
              ]}
            >
              <Icon
                name={icon}
                size={18}
                color={danger ? colors.danger : iconTone === 'accent' ? tint.stroke : colors.text}
                strokeWidth={2}
              />
            </View>
          )
        ))}

      <View style={styles.text}>
        <Text style={[styles.rowLabel, danger && styles.rowLabelDanger]} numberOfLines={wrap ? undefined : 2}>
          {label}
        </Text>
        {!!sub && (
          <Text
            style={styles.rowSub}
            numberOfLines={isSubAddress ? 1 : wrap ? undefined : 2}
            ellipsizeMode={isSubAddress ? 'middle' : 'tail'}
          >
            {sub}
          </Text>
        )}
        {isValueStacked && valueText}
      </View>

      {!isValueStacked && valueText}

      {trailing}

      {chevron && <Icon name="chevron-right" size={18} color={danger ? colors.danger : colors.muted} strokeWidth={2} />}
    </>
  );

  if (!onPress) {
    return (
      <View
        style={[styles.row, selected && styles.rowSelected]}
        accessible
        accessibilityLabel={accessibilityLabel}
        accessibilityRole={accessibilityRole}
      >
        {content}
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.row, selected && styles.rowSelected, disabled && styles.rowDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, ...(selected !== undefined && { selected }) }}
    >
      {content}
    </TouchableOpacity>
  );
};

export default ListRow;
