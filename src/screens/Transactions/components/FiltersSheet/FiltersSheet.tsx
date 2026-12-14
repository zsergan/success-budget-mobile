import { Text, TouchableOpacity, View } from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AssignmentKey } from '@api/models';
import { AssignmentAvatar, BottomSheetModal as BottomModal, Button, Icon, SegmentedControl } from '@components';
import { useSheetPresence, useTheme, useThemedStyles } from '@hooks';
import type { FilterOption, TypeChoice } from '@screens/Transactions/historyFilterOptions';
import { activeFilterCount, TYPE_OPTIONS } from '@screens/Transactions/historyFilterOptions';
import type { HistoryFilters } from '@screens/Transactions/hooks/useTransactionsData';
import type { TransactionType } from '@shared/enums';
import theme from '@shared/theme';

import createStyles from './style';

interface Props {
  isOpen: boolean;
  filters: HistoryFilters;
  assignmentOptions: FilterOption<AssignmentKey>[];
  selfId?: number;
  onChangeType: (transactionType: TransactionType | undefined) => void;
  onChangeAssignment: (option: FilterOption<AssignmentKey>) => void;
  onClear: () => void;
  // Close, a swipe or the backdrop.
  onClose: () => void;
}

const summaryOf = (count: number) =>
  count ? `${count} ${count === 1 ? 'filter' : 'filters'} on · changes apply at once` : 'Changes apply at once';

// How History is narrowed besides its period: Type and Assigned to in one sheet. Each choice applies at once and the
// sheet stays open over the updated list.
const FiltersSheet = ({
  isOpen,
  filters,
  assignmentOptions,
  selfId,
  onChangeType,
  onChangeAssignment,
  onClear,
  onClose,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { ref, settleDismiss } = useSheetPresence(isOpen);
  const count = activeFilterCount(filters);

  return (
    <BottomModal
      ref={ref}
      dynamicSizing
      showHandle
      onDismiss={() => {
        if (settleDismiss()) onClose();
      }}
    >
      <BottomSheetScrollView contentContainerStyle={{ paddingBottom: theme.spacing.xl + insets.bottom }}>
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text style={styles.title} accessibilityRole="header">
              Filters
            </Text>
            <Text style={styles.summary}>{summaryOf(count)}</Text>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.6}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <View style={styles.closeCircle}>
              <Icon name="close" size={13} color={colors.text} strokeWidth={2.2} />
            </View>
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionTitle, styles.typeTitle]} accessibilityRole="header">
          Type
        </Text>
        <SegmentedControl<TypeChoice>
          style={styles.segments}
          options={TYPE_OPTIONS}
          value={filters.transactionType ?? 'all'}
          onChange={(choice) => onChangeType(choice === 'all' ? undefined : choice)}
          accessibilityLabel="Type"
        />

        <Text style={[styles.sectionTitle, styles.assignmentTitle]} accessibilityRole="header">
          Assigned to
        </Text>
        {assignmentOptions.map((option) => {
          const isSelected = option.value === filters.assignment;

          return (
            <View key={option.key}>
              {option.section && <Text style={styles.section}>{option.section}</Text>}

              <TouchableOpacity
                style={styles.row}
                onPress={() => onChangeAssignment(option)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                {option.subject ? (
                  <AssignmentAvatar subject={option.subject} selfId={selfId} size={32} />
                ) : (
                  <View style={styles.iconBox}>
                    <Icon name="list" size={16} color={colors.text} strokeWidth={2} />
                  </View>
                )}

                <View style={styles.texts}>
                  <Text style={styles.label} numberOfLines={2}>
                    {option.label}
                  </Text>
                  {option.sub && <Text style={styles.sub}>{option.sub}</Text>}
                </View>

                {isSelected && <Icon name="check" size={16} color={colors.text} strokeWidth={2.4} />}
              </TouchableOpacity>
            </View>
          );
        })}

        {count > 0 && <Button style={styles.clear} variant="outline" title="Clear filters" onPress={onClear} />}
      </BottomSheetScrollView>
    </BottomModal>
  );
};

export default FiltersSheet;
