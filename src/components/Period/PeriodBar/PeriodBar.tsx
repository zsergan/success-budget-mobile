import { Text, TouchableOpacity, View } from 'react-native';

import Icon from '@components/Icon/Icon';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { Period, PeriodUnit } from '@shared/utils';
import { formatRangeLabel, getPeriodUnit, toDateRange } from '@shared/utils';

import createStyles, { PRESET_FILL, RANGE_FILL } from './style';

const PRESETS: { value: PeriodUnit; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

const slop = (fill: number) => ({ top: (44 - fill) / 2, bottom: (44 - fill) / 2 });

interface Props {
  period: Period;
  onPresetPress: (unit: PeriodUnit) => void;
  onOpenPicker: () => void;
  onReset: () => void;
}

// The period rows of a glass header: the range, which opens the period sheet, Reset for a custom range, and presets.
const PeriodBar = ({ period, onPresetPress, onOpenPicker, onReset }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const rangeLabel = formatRangeLabel(toDateRange(period));

  return (
    <View>
      <View style={styles.rangeRow}>
        <TouchableOpacity
          style={styles.rangeButton}
          onPress={onOpenPicker}
          hitSlop={slop(RANGE_FILL)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Period ${rangeLabel}`}
        >
          <Icon name="calendar" size={16} color={colors.text} strokeWidth={1.8} />

          <Text style={styles.rangeLabel} numberOfLines={1}>
            {rangeLabel}
          </Text>

          <Icon name="chevron-down" size={14} color={colors.muted} strokeWidth={2} />
        </TouchableOpacity>

        {period.kind === 'custom' && (
          <TouchableOpacity
            style={styles.resetChip}
            onPress={onReset}
            hitSlop={slop(RANGE_FILL)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Reset period"
          >
            <Icon name="close" size={13} color={colors.text} strokeWidth={2.1} />
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.presetsRow}>
        {PRESETS.map((preset) => {
          const active = getPeriodUnit(period) === preset.value;

          return (
            <View key={preset.value} style={styles.presetTarget}>
              <TouchableOpacity
                style={[styles.presetChip, active && styles.presetChipActive]}
                onPress={() => onPresetPress(preset.value)}
                hitSlop={slop(PRESET_FILL)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.presetText, active && styles.presetTextActive]}>{preset.label}</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default PeriodBar;
