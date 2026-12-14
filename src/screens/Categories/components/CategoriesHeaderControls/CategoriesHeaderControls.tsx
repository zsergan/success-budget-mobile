import { Text, TextInput, TouchableOpacity, View } from 'react-native';

import { Icon, SegmentedControl } from '@components';
import { useTheme, useThemedStyles } from '@hooks';
import type { CategorySegment } from '../../hooks/useCategoryList';

import createStyles from './style';

interface Props {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isSearching: boolean;
  resultNote: string;
  segment: CategorySegment;
  onSegmentChange: (segment: CategorySegment) => void;
  counts: Record<CategorySegment, number>;
}

// Search, its result line and the Expenses / Income / Archived control, drawn in the pushed header's glass.
const CategoriesHeaderControls = ({
  searchQuery,
  onSearchChange,
  isSearching,
  resultNote,
  segment,
  onSegmentChange,
  counts,
}: Props) => {
  const { scheme, colorTheme } = useTheme();
  const { colors } = colorTheme;
  const styles = useThemedStyles(createStyles);

  const segmentOptions = (
    [
      { value: 'expenses', label: 'Expenses', count: counts.expenses },
      { value: 'income', label: 'Income', count: counts.income },
      { value: 'archived', label: 'Archived', count: counts.archived },
    ] as const
  ).map((option) => ({ ...option, value: option.value as CategorySegment }));

  return (
    <View style={styles.root}>
      <View style={[styles.searchRow, isSearching && styles.searchRowActive]}>
        <Icon name="search" size={16} color={isSearching ? colors.text : colors.muted} strokeWidth={2} />

        <TextInput
          keyboardAppearance={scheme}
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={onSearchChange}
          placeholder="Search categories"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search categories"
          returnKeyType="search"
        />

        {isSearching && (
          <TouchableOpacity
            style={styles.clear}
            onPress={() => onSearchChange('')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Icon name="close" size={10} color={colors.muted} strokeWidth={2.6} />
          </TouchableOpacity>
        )}
      </View>

      {isSearching && <Text style={styles.resultNote}>{resultNote}</Text>}

      <SegmentedControl
        style={styles.segments}
        options={segmentOptions}
        value={segment}
        onChange={onSegmentChange}
        accessibilityLabel="Categories"
      />
    </View>
  );
};

export default CategoriesHeaderControls;
