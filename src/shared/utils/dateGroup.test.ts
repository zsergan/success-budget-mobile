import type { TransactionModel } from '@api/models';
import { AppColor, TransactionKind, TransactionType } from '@shared/enums';
import { formatDayHeading, groupRowsByDay } from './dateGroup';

const TODAY = '2026-10-06';

const row = (
  id: string,
  date: string,
  transactionType: TransactionType,
  amount: string,
  kind = TransactionKind.REGULAR,
): TransactionModel => ({
  id,
  kind,
  transactionType,
  amount,
  date,
  description: null,
  version: 1,
  author: { userId: 7, name: 'Zakhar', status: 'member', source: 'recorded' },
  assignment: { kind: 'member', person: { userId: 7, name: 'Zakhar', status: 'member' } },
  category: { id: 1, name: 'Food', transactionType, icon: 'grocery', color: AppColor.SLATE, isArchived: false },
});

describe('formatDayHeading', () => {
  it('names today and yesterday, with the weekday and date beside them', () => {
    expect(formatDayHeading('2026-10-06', TODAY)).toEqual({ name: 'Today', detail: 'Tue, Oct 6' });
    expect(formatDayHeading('2026-10-05', TODAY)).toEqual({ name: 'Yesterday', detail: 'Mon, Oct 5' });
  });

  it('names an older day by its weekday and adds the year when it is not this one', () => {
    expect(formatDayHeading('2026-08-29', TODAY)).toEqual({ name: 'Sat', detail: 'Aug 29' });
    expect(formatDayHeading('2024-08-29', TODAY)).toEqual({ name: 'Thu', detail: 'Aug 29, 2024' });
  });

  it('names yesterday across a year boundary', () => {
    expect(formatDayHeading('2025-12-31', '2026-01-01')).toEqual({ name: 'Yesterday', detail: 'Wed, Dec 31, 2025' });
    expect(formatDayHeading('2025-12-31', '2026-01-02')).toEqual({ name: 'Wed', detail: 'Dec 31, 2025' });
  });
});

describe('groupRowsByDay', () => {
  it('groups by the stored date, not by the label, and keeps the server’s order', () => {
    const groups = groupRowsByDay(
      [
        row('a', '2026-10-06', TransactionType.EXPENSE, '10'),
        row('b', '2025-10-06', TransactionType.EXPENSE, '5'),
        row('c', '2025-10-06', TransactionType.INCOME, '1'),
      ],
      { today: TODAY },
    );

    expect(groups.map(({ items }) => items.map(({ id }) => id))).toEqual([['a'], ['b', 'c']]);
    expect(groups.map(({ key, name, detail }) => [key, name, detail])).toEqual([
      ['2026-10-06', 'Today', 'Tue, Oct 6'],
      ['2025-10-06', 'Mon', 'Oct 6, 2025'],
    ]);
  });

  it('keeps a date’s rows together across pages, in the order they came', () => {
    const rows = [
      row('newest', '2026-09-01', TransactionType.EXPENSE, '10'),
      row('older', '2026-09-01', TransactionType.EXPENSE, '5'),
      row('next-page', '2026-09-01', TransactionType.EXPENSE, '1'),
    ];

    expect(groupRowsByDay(rows, { today: '2026-09-02' })).toEqual([
      { key: '2026-09-01', name: 'Yesterday', detail: 'Tue, Sep 1', items: rows },
    ]);
  });
});
