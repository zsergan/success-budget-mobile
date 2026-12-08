import type { AssignmentBreakdownItem, CategoryBreakdownItem, StatisticsBreakdown, StatisticsSummary } from '@api/dto';
import { AppColor, TransactionType } from '@shared/enums';
import { buildStatsItems, getPreviewHiddenKeys } from './statsItems';

const category = (id: number): CategoryBreakdownItem => ({
  kind: 'category',
  key: `category:${id}`,
  id,
  name: `Category ${id}`,
  icon: 'Grocery',
  color: AppColor.SLATE,
  is_archived: false,
  opens_history: true,
  amount: '10.00',
  percent: 10,
});

const member = (id: number): AssignmentBreakdownItem => ({
  kind: 'member',
  key: `member:${id}`,
  user_id: id,
  name: `Member ${id}`,
  status: 'member',
  opens_history: true,
  amount: '10.00',
  percent: 10,
});

const special = (kind: 'space' | 'unassigned'): AssignmentBreakdownItem => ({
  kind,
  key: kind,
  user_id: null,
  name: null,
  status: null,
  opens_history: true,
  amount: '5.00',
  percent: 5,
});

const service = { id: null, name: null, icon: null, color: null, is_archived: false, opens_history: false } as const;

const breakdown = (sourceCount = 8, type = TransactionType.EXPENSE): StatisticsBreakdown =>
  ({
    transaction_type: type,
    total: { amount: '80.00', count: sourceCount },
    by_category: {
      total_amount: '80.00',
      source_count: sourceCount,
      primary_items: [category(1), category(2)],
      other: {
        ...service,
        kind: 'other',
        key: 'other',
        amount: '20.00',
        percent: 20,
        children: [category(3), category(4)],
      },
    },
    by_assignment: {
      total_amount: '80.00',
      source_count: sourceCount,
      primary_items: [member(1), special('space'), special('unassigned')],
      other: { kind: 'other', key: 'other', opens_history: false, amount: '5.00', percent: 5, children: [member(2)] },
    },
  }) as StatisticsBreakdown;

const keys = (items: ReturnType<typeof buildStatsItems>) => items.map((item) => item.key);

const build = (
  breakdownData: StatisticsBreakdown | undefined,
  options: Partial<Parameters<typeof buildStatsItems>[0]> = {},
) =>
  buildStatsItems({
    breakdown: breakdownData,
    cycleSummary: undefined,
    mode: 'category',
    isOtherExpanded: false,
    isFullList: false,
    ...options,
  });

// `count` main categories, and Other with two children when asked for.
const withCategories = (count: number, hasOther: boolean): StatisticsBreakdown => {
  const data = breakdown();

  return {
    ...data,
    by_category: {
      ...data.by_category,
      primary_items: Array.from({ length: count }, (_, index) => category(index + 1)),
      other: hasOther ? data.by_category.other : null,
    },
  };
};

const rowKeys = (items: ReturnType<typeof buildStatsItems>) =>
  items.filter((item) => item.kind === 'row').map((item) => item.key.replace('expense:category:', ''));

describe('buildStatsItems', () => {
  it('puts the summary first, then the breakdown with its donut and rows, then the trend', () => {
    expect(keys(build(breakdown()))).toEqual([
      'summary',
      'breakdownHeader',
      'donut',
      'expense:category:category:1',
      'expense:category:category:2',
      'expense:category:other',
      'trend',
    ]);
  });

  it('inserts the expanded children right after Other and closes the card on the last one', () => {
    const rows = build(breakdown(), { isOtherExpanded: true }).filter((item) => item.kind === 'row');

    expect(rows.map((row) => [row.key, row.isChild])).toEqual([
      ['expense:category:category:1', false],
      ['expense:category:category:2', false],
      ['expense:category:other', false],
      ['expense:category:other:category:3', true],
      ['expense:category:other:category:4', true],
    ]);
    expect(rows.map((row) => row.isFirst)).toEqual([true, false, false, false, false]);
    expect(rows.map((row) => row.isLast)).toEqual([false, false, false, false, true]);
  });

  it.each([
    [1, false],
    [4, false],
    [4, true],
    [5, false],
  ])('shows all %i categories (Other: %s) with no Show all', (count, hasOther) => {
    const items = build(withCategories(count, hasOther));

    expect(rowKeys(items)).toHaveLength(count + (hasOther ? 1 : 0));
    expect(items.find((item) => item.kind === 'more')).toBeUndefined();
  });

  it('previews four of six or more groups, counting Other as one, and closes the card on Show all', () => {
    const six = build(withCategories(6, false));

    expect(rowKeys(six)).toEqual(['category:1', 'category:2', 'category:3', 'category:4']);
    expect(six.find((item) => item.kind === 'more')).toEqual({
      kind: 'more',
      key: 'more',
      isFull: false,
      hiddenCount: 2,
      hidesOther: false,
    });
    expect(six.filter((item) => item.kind === 'row').at(-1)).toMatchObject({ isLast: false });
    expect(keys(six).slice(-2)).toEqual(['more', 'trend']);

    const seven = build(withCategories(6, true), { isOtherExpanded: true });
    expect(seven.find((item) => item.kind === 'more')).toMatchObject({ hiddenCount: 3, hidesOther: true });
    expect(rowKeys(seven)).not.toContain('other:category:3');
  });

  it('lists every group and Other’s open children with the full list, keeping the action to collapse it', () => {
    const items = build(withCategories(6, true), { isFullList: true, isOtherExpanded: true });

    expect(rowKeys(items)).toEqual([
      'category:1',
      'category:2',
      'category:3',
      'category:4',
      'category:5',
      'category:6',
      'other',
      'other:category:3',
      'other:category:4',
    ]);
    expect(items.find((item) => item.kind === 'more')).toMatchObject({ isFull: true, hiddenCount: 3 });
  });

  it('never previews an assignment breakdown, so the whole space and nobody always show, before Other', () => {
    const data = breakdown();
    const many: StatisticsBreakdown = {
      ...data,
      by_assignment: {
        ...data.by_assignment,
        primary_items: [member(1), member(3), member(4), member(5), special('space'), special('unassigned')],
      },
    };
    const items = build(many, { mode: 'assignment', isOtherExpanded: true });

    expect(items.find((item) => item.kind === 'more')).toBeUndefined();
    expect(keys(items).slice(3, -1)).toEqual([
      'expense:assignment:member:1',
      'expense:assignment:member:3',
      'expense:assignment:member:4',
      'expense:assignment:member:5',
      'expense:assignment:space',
      'expense:assignment:unassigned',
      'expense:assignment:other',
      'expense:assignment:other:member:2',
    ]);
    expect(getPreviewHiddenKeys(many.by_assignment.primary_items, 'assignment')).toEqual([]);
  });

  it('keys the rows and the donut data by the breakdown type', () => {
    const items = build(breakdown(8, TransactionType.INCOME));

    expect(items.find((item) => item.kind === 'donut')).toMatchObject({ type: TransactionType.INCOME });
    expect(keys(items).slice(3, -1)).toEqual([
      'income:category:category:1',
      'income:category:category:2',
      'income:category:other',
    ]);
  });

  it('shows the empty message by count, with no donut, telling no data from a zero total', () => {
    const empty = (breakdownData: StatisticsBreakdown, summary?: Partial<StatisticsSummary>) =>
      build(breakdownData, { cycleSummary: summary as StatisticsSummary | undefined }).slice(2, -1);

    expect(empty(breakdown(0))).toEqual([
      {
        kind: 'breakdownEmpty',
        key: 'breakdownEmpty',
        type: TransactionType.EXPENSE,
        isZeroTotal: false,
        canSwitch: false,
      },
    ]);
    expect(
      empty({ ...breakdown(0), total: { amount: '0.00', count: 2 } }, { income: { amount: '17.00', count: 1 } }),
    ).toMatchObject([{ isZeroTotal: true, canSwitch: true }]);
    expect(
      empty(breakdown(0, TransactionType.INCOME), {
        income: { amount: '0.00', count: 0 },
        expense: { amount: '0.00', count: 3 },
      }),
    ).toMatchObject([{ type: TransactionType.INCOME, canSwitch: false }]);
  });

  it('holds the breakdown place while it has no data, still above the trend', () => {
    expect(keys(build(undefined))).toEqual(['summary', 'breakdownHeader', 'breakdownStatus', 'trend']);
  });
});
