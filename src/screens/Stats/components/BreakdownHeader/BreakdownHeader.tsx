import { Text, View } from 'react-native';

import ChoiceChip from '@components/Chip/ChoiceChip/ChoiceChip';
import SegmentedControl from '@components/SegmentedControl/SegmentedControl';
import { useTheme, useThemedStyles } from '@hooks';
import type { BreakdownMode } from '@screens/Stats/statsItems';
import { TransactionType } from '@shared/enums';

import createStyles from './style';

const MODES: { value: BreakdownMode; label: string }[] = [
  { value: 'category', label: 'By category' },
  { value: 'assignment', label: 'By assignment' },
];

interface Props {
  type: TransactionType;
  mode: BreakdownMode;
  onTypeChange: (type: TransactionType) => void;
  onModeChange: (mode: BreakdownMode) => void;
}

// The block's content type is its one segmented control; the grouping, a second choice, is choice chips under it.
const BreakdownHeader = ({ type, mode, onTypeChange, onModeChange }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        {`${type === TransactionType.INCOME ? 'Income' : 'Spending'} by ${mode}`}
      </Text>

      <SegmentedControl
        size="compact"
        options={[
          { value: TransactionType.EXPENSE, label: 'Expense', icon: 'expense', iconColor: colors.danger },
          { value: TransactionType.INCOME, label: 'Income', icon: 'income', iconColor: colors.ok },
        ]}
        value={type}
        onChange={(next) => next !== type && onTypeChange(next)}
        accessibilityLabel="Breakdown type"
      />

      <View style={styles.modes}>
        {MODES.map((option) => (
          <ChoiceChip
            key={option.value}
            label={option.label}
            isSelected={option.value === mode}
            onPress={() => option.value !== mode && onModeChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
};

export default BreakdownHeader;
