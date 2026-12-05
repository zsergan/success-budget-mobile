import { Pressable, Text, TouchableOpacity, View } from 'react-native';

import type { AssignmentBreakdownItem, StatisticsBreakdown } from '@api/dto';
import type { AssignmentKey } from '@api/models';
import type { AvatarSubject } from '@components';
import { AssignmentAvatar, Icon, SectionTitle, TinyButton } from '@components';
import { useTheme, useThemedStyles } from '@hooks';
import { homeAssignmentRows, homeMoney } from '@screens/Home/homeFigures';
import createBreakdownStyles from '@screens/Home/components/TopSpending/style';
import BreakdownSkeleton from '@screens/Home/components/BreakdownSkeleton/BreakdownSkeleton';
import { assignmentItemLabel, assignmentKeyColor } from '@shared/utils';

interface Props {
  breakdown: StatisticsBreakdown | undefined;
  isLoading: boolean;
  hasError: boolean;
  currencyCode?: string;
  isHidden: boolean;
  selfId?: number;
  // A line under the title, e.g. when the user is the only active member.
  subtitle?: string;
  onOpenRow: (item: AssignmentBreakdownItem, name: string) => void;
  onSeeAll: () => void;
  onRetry: () => void;
}

const subjectOf = (item: AssignmentBreakdownItem): AvatarSubject => {
  if (item.kind === 'space' || item.kind === 'unassigned') return { kind: item.kind };
  if (item.kind === 'deleted_member') return { kind: 'member', userId: null, name: null, status: 'deleted' };

  return { kind: 'member', userId: item.user_id, name: item.name, status: item.status ?? 'member' };
};

// Who the month's expenses were for. The whole space and nobody keep rows of their own; each row opens its expenses.
const AssignmentSpending = ({
  breakdown,
  isLoading,
  hasError,
  currencyCode,
  isHidden,
  selfId,
  subtitle,
  onOpenRow,
  onSeeAll,
  onRetry,
}: Props) => {
  const colorTheme = useTheme().colorTheme;
  const { colors } = colorTheme;
  const styles = useThemedStyles(createBreakdownStyles);
  const { rows, hidden } = breakdown ? homeAssignmentRows(breakdown.by_assignment) : { rows: [], hidden: 0 };
  const max = Math.max(...rows.map(({ amount }) => Number(amount)), 0);

  return (
    <>
      <SectionTitle
        style={styles.title}
        title="Spending by assignment"
        subtitle={subtitle}
        button={
          hidden > 0 && (
            <TinyButton
              title="See all"
              variant="link"
              accessibilityLabel="Spending by assignment: see all"
              onPress={onSeeAll}
            />
          )
        }
      />

      {breakdown ? (
        rows.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardEmpty}>No expenses this month.</Text>
          </View>
        ) : (
          <View style={[styles.card, styles.cardAssignment]}>
            {rows.map((row, index) => {
              const name = assignmentItemLabel(row, selfId);
              const isGone = row.kind === 'deleted_member' || row.status === 'former_member';

              return (
                <Pressable
                  key={row.key}
                  style={({ pressed }) => [
                    styles.row,
                    styles.rowAssignment,
                    index > 0 && styles.rowSeparated,
                    pressed && styles.rowPressed,
                  ]}
                  onPress={() => onOpenRow(row, name)}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, ${homeMoney(row.amount, currencyCode, isHidden)}. Show its expenses`}
                >
                  <AssignmentAvatar subject={subjectOf(row)} selfId={selfId} size={34} />

                  <View style={[styles.body, styles.bodyAssignment]}>
                    <View style={styles.line}>
                      <Text style={[styles.name, isGone && styles.nameMuted]} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.amount}>{homeMoney(row.amount, currencyCode, isHidden)}</Text>
                    </View>

                    <View style={[styles.track, styles.trackThin]}>
                      <View
                        style={[
                          styles.fill,
                          styles.fillThin,
                          {
                            width: `${max > 0 ? (Number(row.amount) / max) * 100 : 0}%`,
                            backgroundColor: assignmentKeyColor(row.key as AssignmentKey, selfId, colorTheme),
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <Icon name="chevron-right" size={14} color={colors.muted} strokeWidth={2} />
                </Pressable>
              );
            })}
          </View>
        )
      ) : isLoading ? (
        <BreakdownSkeleton variant="assignment" accessibilityLabel="Loading spending by assignment" />
      ) : (
        hasError && (
          <View style={styles.placeholder}>
            <Text style={styles.empty}>Couldn’t load the breakdown.</Text>
            <TouchableOpacity onPress={onRetry} hitSlop={8} accessibilityRole="button">
              <Text style={styles.retry}>Retry</Text>
            </TouchableOpacity>
          </View>
        )
      )}
    </>
  );
};

export default AssignmentSpending;
