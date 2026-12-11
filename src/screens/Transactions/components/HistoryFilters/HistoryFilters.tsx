import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { AvatarSubject } from '@components';
import { AssignmentAvatar, FilterChip } from '@components';
import { useThemedStyles } from '@hooks';
import { useAppSelector } from '@redux/hooks';
import { selectProfileId } from '@redux/state/profile/selectors';
import { TransactionType } from '@shared/enums';
import type { HistoryFilters as Filters } from '@screens/Transactions/hooks/useTransactionsData';

import createStyles from './style';

interface Props {
  periodLabel: string;
  // Another period than the current month.
  isPeriodSet: boolean;
  onOpenPeriod: () => void;
  filters: Filters;
  onOpenType: () => void;
  onOpenAssignment: () => void;
  onClearType: () => void;
  onClearAssignment: () => void;
}

const subjectOf = (key: NonNullable<Filters['assignment']>, name: string | undefined): AvatarSubject => {
  if (key === 'space' || key === 'unassigned') return { kind: key };
  if (key === 'deleted_member') return { kind: 'member', userId: null, name: null, status: 'deleted' };

  return { kind: 'member', userId: Number(key.slice('member:'.length)), name: name ?? null, status: 'member' };
};

interface Chip {
  id: string;
  label: string;
  isSet: boolean;
  onOpen: () => void;
  openLabel: string;
  // A set filter is taken off with ✕; the period is changed only in its sheet.
  onClear?: () => void;
  leading?: ReactNode;
}

// What History lists: its period, type and assignment, as chips on the glass header that wrap to more rows instead
// of being cut. A chip opens its choices.
const HistoryFilters = ({
  periodLabel,
  isPeriodSet,
  onOpenPeriod,
  filters,
  onOpenType,
  onOpenAssignment,
  onClearType,
  onClearAssignment,
}: Props) => {
  const styles = useThemedStyles(createStyles);
  const selfId = useAppSelector(selectProfileId);
  const { transactionType, assignment, assignmentName } = filters;

  const chip = ({ id, label, isSet, onOpen, openLabel, onClear, leading }: Chip) => (
    <FilterChip
      key={id}
      label={label}
      isActive={isSet}
      onPress={onOpen}
      accessibilityLabel={`${label}. ${openLabel}`}
      onClear={onClear}
      leading={leading}
      isOnGlass
    />
  );

  return (
    <View style={styles.row}>
      {chip({ id: 'period', label: periodLabel, isSet: isPeriodSet, onOpen: onOpenPeriod, openLabel: 'Change period' })}
      {chip({
        id: 'type',
        label: transactionType === TransactionType.EXPENSE ? 'Expenses' : transactionType ? 'Income' : 'All types',
        isSet: !!transactionType,
        onOpen: onOpenType,
        openLabel: 'Change filter',
        onClear: onClearType,
      })}
      {chip({
        id: 'assignment',
        label: assignment ? (assignmentName ?? 'Assigned') : 'All transactions',
        isSet: !!assignment,
        onOpen: onOpenAssignment,
        openLabel: 'Change filter',
        onClear: onClearAssignment,
        leading: assignment && (
          <AssignmentAvatar subject={subjectOf(assignment, assignmentName)} selfId={selfId} size={20} />
        ),
      })}
    </View>
  );
};

export default HistoryFilters;
