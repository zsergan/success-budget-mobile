import { Text, TouchableOpacity, View } from 'react-native';

import { Icon } from '@components';
import { useLayout, useTheme, useThemedStyles } from '@hooks';

import createStyles, { RETURN_ROW_FONT_SCALE } from './style';

interface Props {
  // "October 2026".
  label: string;
  isCurrent: boolean;
  // The current month's name, for the way back from an earlier one.
  currentName: string;
  onPrevious: () => void;
  onNext: () => void;
  onBackToCurrent: () => void;
}

// The month every block of Home is about; there is no month after the current one. Every control shares one centre
// line and a 44 pt target around a smaller chip.
const MonthNavigator = ({ label, isCurrent, currentName, onPrevious, onNext, onBackToCurrent }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useLayout();
  // With larger text the way back gets a row of its own, so the month row never wraps.
  const hasReturnRow = !isCurrent && fontScale > RETURN_ROW_FONT_SCALE;

  const backToCurrent = (
    <TouchableOpacity
      style={[styles.returnTouch, hasReturnRow && styles.returnTouchRow]}
      onPress={onBackToCurrent}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <View style={[styles.returnChip, hasReturnRow && styles.returnChipRow]}>
        <Icon name="undo" size={hasReturnRow ? 12 : 11} color={colors.onSecondary} strokeWidth={2.2} />
        <Text style={[styles.returnText, hasReturnRow && styles.returnTextRow]} numberOfLines={1}>
          {`Back to ${currentName}`}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View>
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.arrowTouch}
          onPress={onPrevious}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <View style={styles.arrowChip}>
            <Icon name="back" size={14} color={colors.text} strokeWidth={2.1} />
          </View>
        </TouchableOpacity>

        <View style={styles.center}>
          <Text style={styles.label} accessibilityRole="header">
            {label}
          </Text>

          {isCurrent ? <Text style={styles.sub}>This month</Text> : !hasReturnRow && backToCurrent}
        </View>

        <TouchableOpacity
          style={styles.arrowTouch}
          onPress={onNext}
          disabled={isCurrent}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: isCurrent }}
        >
          <View style={[styles.arrowChip, isCurrent && styles.arrowDisabled]}>
            <Icon name="forward" size={14} color={colors.text} strokeWidth={2.1} />
          </View>
        </TouchableOpacity>
      </View>

      {hasReturnRow && <View style={styles.returnRow}>{backToCurrent}</View>}
    </View>
  );
};

export default MonthNavigator;
