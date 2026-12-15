import { View } from 'react-native';

import { FilterChip } from '@components';
import { useThemedStyles } from '@hooks';

import createStyles from './style';

interface Props {
  periodLabel: string;
  // Another period than the current month.
  isPeriodSet: boolean;
  onOpenPeriod: () => void;
  // Type and assignment filters on.
  filterCount: number;
  onOpenFilters: () => void;
}

// What History lists, as one chip row on the glass header: the period, which gives way and truncates, and Filters with
// the number of filters on. Each opens its sheet.
const HistoryFilters = ({ periodLabel, isPeriodSet, onOpenPeriod, filterCount, onOpenFilters }: Props) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={styles.period}>
        <FilterChip
          label={periodLabel}
          isActive={isPeriodSet}
          onPress={onOpenPeriod}
          accessibilityLabel={`${periodLabel}. Change period`}
          isOnGlass
        />
      </View>

      <View style={styles.filters}>
        <FilterChip
          label="Filters"
          icon="filter"
          count={filterCount}
          isActive={filterCount > 0}
          onPress={onOpenFilters}
          accessibilityLabel={filterCount ? `Filters, ${filterCount} active` : 'Filters, none active'}
          isOnGlass
        />
      </View>
    </View>
  );
};

export default HistoryFilters;
