import type {
  AssignmentBreakdownItem,
  AssignmentOtherItem,
  CategoryBreakdownItem,
  Money,
  OtherBreakdownItem,
  StatisticsBreakdown,
  StatisticsSummary,
} from '@api/dto';
import { TransactionType } from '@shared/enums';

export type BreakdownMode = 'category' | 'assignment';

export type BreakdownGroup =
  CategoryBreakdownItem | OtherBreakdownItem<CategoryBreakdownItem> | AssignmentBreakdownItem | AssignmentOtherItem;

export type BreakdownRowItem = {
  kind: 'row';
  key: string;
  group: BreakdownGroup;
  currency: string;
  isChild: boolean;
  isFirst: boolean;
  isLast: boolean;
};

// With more than this many category groups only the first PREVIEW_ROWS show until the full list is opened.
export const PREVIEW_LIMIT = 5;
export const PREVIEW_ROWS = 4;

export type StatsItem =
  | { kind: 'summary'; key: 'summary' }
  | { kind: 'trend'; key: 'trend' }
  | { kind: 'breakdownHeader'; key: 'breakdownHeader' }
  | { kind: 'breakdownStatus'; key: 'breakdownStatus' }
  | {
      kind: 'breakdownEmpty';
      key: 'breakdownEmpty';
      type: TransactionType;
      // There are transactions of this type, all of zero amount.
      isZeroTotal: boolean;
      // The other type has a positive total in the same space and period.
      canSwitch: boolean;
    }
  | {
      kind: 'donut';
      key: 'donut';
      type: TransactionType;
      groups: BreakdownGroup[];
      totalAmount: Money;
      sourceCount: number;
      currency: string;
    }
  | BreakdownRowItem
  | {
      kind: 'more';
      key: 'more';
      isFull: boolean;
      // Top-level groups past the preview, Other counted as one.
      hiddenCount: number;
      hidesOther: boolean;
    };

// The category groups past the preview, or none when every group shows anyway. A preview only hides rows; it never
// regroups them, so Other stays the backend's own.
export const getPreviewHiddenKeys = (groups: { key: string }[], mode: BreakdownMode) =>
  mode === 'category' && groups.length > PREVIEW_LIMIT ? groups.slice(PREVIEW_ROWS).map((group) => group.key) : [];

export const toGroups = (breakdown: StatisticsBreakdown, mode: BreakdownMode): BreakdownGroup[] => {
  if (mode === 'category') {
    const { primary_items, other } = breakdown.by_category;

    return other ? [...primary_items, other] : primary_items;
  }

  const { primary_items, other } = breakdown.by_assignment;

  return other ? [...primary_items, other] : primary_items;
};

// Every block is its own list item, and Other's children follow it as plain rows, so expanding Other or the full
// list only inserts items instead of growing a nested list. The breakdown comes before the trend.
export const buildStatsItems = ({
  breakdown,
  cycleSummary,
  mode,
  isOtherExpanded,
  isFullList,
}: {
  breakdown: StatisticsBreakdown | undefined;
  // The summary of the breakdown's own cycle; an earlier cycle's one may no longer hold.
  cycleSummary: StatisticsSummary | undefined;
  mode: BreakdownMode;
  isOtherExpanded: boolean;
  isFullList: boolean;
}): StatsItem[] => {
  const hasSources = !!breakdown && breakdown.by_category.source_count > 0;
  const items: StatsItem[] = [
    { kind: 'summary', key: 'summary' },
    { kind: 'breakdownHeader', key: 'breakdownHeader' },
  ];
  const trend: StatsItem = { kind: 'trend', key: 'trend' };

  if (!breakdown) return [...items, { kind: 'breakdownStatus', key: 'breakdownStatus' }, trend];

  const { currency, transaction_type: type } = breakdown;

  if (!hasSources) {
    const otherType = type === TransactionType.EXPENSE ? TransactionType.INCOME : TransactionType.EXPENSE;
    const empty: StatsItem = {
      kind: 'breakdownEmpty',
      key: 'breakdownEmpty',
      type,
      isZeroTotal: breakdown.total.count > 0,
      canSwitch: Number(cycleSummary?.[otherType].amount ?? 0) > 0,
    };

    return [...items, empty, trend];
  }

  const groups = toGroups(breakdown, mode);
  const { total_amount, source_count } = mode === 'category' ? breakdown.by_category : breakdown.by_assignment;
  const hidden = getPreviewHiddenKeys(groups, mode);
  const shown = isFullList ? groups : groups.filter((group) => !hidden.includes(group.key));
  const more: StatsItem[] = hidden.length
    ? [
        {
          kind: 'more',
          key: 'more',
          isFull: isFullList,
          hiddenCount: hidden.length,
          hidesOther: groups.some((group) => group.kind === 'other' && hidden.includes(group.key)),
        },
      ]
    : [];

  const rows: Omit<BreakdownRowItem, 'isFirst' | 'isLast'>[] = [];
  shown.forEach((group) => {
    rows.push({ kind: 'row', key: `${type}:${mode}:${group.key}`, group, currency, isChild: false });

    if (group.kind === 'other' && isOtherExpanded) {
      (group.children as BreakdownGroup[]).forEach((child) =>
        rows.push({ kind: 'row', key: `${type}:${mode}:other:${child.key}`, group: child, currency, isChild: true }),
      );
    }
  });

  return [
    ...items,
    { kind: 'donut', key: 'donut', type, groups, totalAmount: total_amount, sourceCount: source_count, currency },
    ...rows.map((row, index) => ({ ...row, isFirst: index === 0, isLast: !more.length && index === rows.length - 1 })),
    ...more,
    trend,
  ];
};
