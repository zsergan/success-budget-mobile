import type { AssignmentBreakdownItem, StatisticsSummary } from '@api/dto';
import type { LimitModel, LimitsModel } from '@api/models';
import { STATS_FIXTURES } from '@screens/Stats/fixtures/statsFixtures';
import {
  homeAssignmentRows,
  homeLimitDaysLeft,
  homeLimitGap,
  homeLimits,
  homeMoney,
  homeResultLine,
} from './homeFigures';

const item = (key: string, amount: string): AssignmentBreakdownItem => ({
  kind: key.startsWith('member:') ? 'member' : (key as AssignmentBreakdownItem['kind']),
  key,
  user_id: key.startsWith('member:') ? Number(key.slice(7)) : null,
  name: key.startsWith('member:') ? `Member ${key.slice(7)}` : null,
  status: key.startsWith('member:') ? 'member' : null,
  amount,
  percent: 0,
  opens_history: true,
});

describe('homeAssignmentRows', () => {
  it('keeps the whole space and nobody however small, and lets the smaller people go first', () => {
    const { rows, total, hidden } = homeAssignmentRows({
      total_amount: '3150.00',
      source_count: 7,
      primary_items: [
        item('member:1', '980.00'),
        item('space', '820.00'),
        item('member:2', '450.00'),
        item('member:3', '300.00'),
        item('member:4', '260.00'),
        item('unassigned', '150.00'),
      ],
      other: {
        kind: 'other',
        key: 'other',
        opens_history: false,
        amount: '190.00',
        percent: 6,
        children: [item('member:5', '190.00')],
      },
    });

    expect(rows.map(({ key }) => key)).toEqual(['member:1', 'space', 'member:2', 'member:3', 'unassigned']);
    expect(total).toBe(7);
    expect(hidden).toBe(2);
  });

  it('shows every group when there are few', () => {
    const { rows, hidden } = homeAssignmentRows({
      total_amount: '100.00',
      source_count: 2,
      primary_items: [item('space', '60.00'), item('member:1', '40.00')],
      other: null,
    });

    expect(rows.map(({ key }) => key)).toEqual(['space', 'member:1']);
    expect(hidden).toBe(0);
  });
});

const summaryOf = (income: string, expense: string, net: string, count = 4): StatisticsSummary => ({
  ...STATS_FIXTURES.month.summary,
  income: { amount: income, count: 0 },
  expense: { amount: expense, count: 0 },
  net,
  transactions_count: count,
});

describe('homeMoney', () => {
  it('hides the figure but keeps the currency', () => {
    expect(homeMoney('1250.00', 'USD', false)).toBe('$1 250.00');
    expect(homeMoney('1250.00', 'USD', true)).toBe('$••••');
    expect(homeMoney('1250.00', 'SEK', true)).toBe('••••\u00a0kr');
  });
});

describe('homeResultLine', () => {
  it('keeps the amount of a deficit on one line', () => {
    expect(homeResultLine(summaryOf('0.00', '2140.00', '-2140.00'), 'USD', false)).not.toMatch(/\d \d/);
  });

  it('names the share of income saved', () => {
    expect(homeResultLine(summaryOf('4200.00', '3150.00', '1050.00'), 'USD', false)).toBe('Saved 25% of income');
    expect(homeResultLine(summaryOf('500.00', '0.00', '500.00'), 'USD', false)).toBe('Saved 100% of income');
  });

  it('says less than 1% when the share rounds to zero', () => {
    expect(homeResultLine(summaryOf('1000.00', '996.00', '4.00'), 'USD', false)).toBe('Saved less than 1% of income');
    expect(homeResultLine(summaryOf('1000.00', '995.00', '5.00'), 'USD', false)).toBe('Saved 1% of income');
  });

  it('names the gap of a deficit, without its amount when amounts are hidden', () => {
    const deficit = summaryOf('3100.00', '3540.00', '-440.00');

    expect(homeResultLine(deficit, 'USD', false)).toBe('Spent $440.00 more than you earned');
    expect(homeResultLine(deficit, 'USD', true)).toBe('Spent more than you earned');
    expect(homeResultLine(summaryOf('0.00', '2140.00', '-2140.00'), 'USD', false)).toBe(
      'Spent $2\u00a0140.00 more than you earned',
    );
  });

  it('keeps the percentage line with hidden amounts', () => {
    expect(homeResultLine(summaryOf('4200.00', '3150.00', '1050.00'), 'USD', true)).toBe('Saved 25% of income');
  });

  it('says a zero net with transactions broke even, and an empty month nothing', () => {
    expect(homeResultLine(summaryOf('1200.00', '1200.00', '0.00'), 'USD', false)).toBe('Spent exactly what you earned');
    expect(homeResultLine(summaryOf('0.00', '0.00', '0.00', 0), 'USD', false)).toBeNull();
  });
});

const limit = (id: number, amount: string, spent: number): LimitModel => ({
  id,
  name: null,
  amount,
  spent,
  inPercent: Math.round((spent / Number(amount)) * 100),
  categories: [],
});
const limitsOf = (total: LimitModel | null, categoryLimits: LimitModel[]): LimitsModel => ({
  period: null,
  total,
  categoryLimits,
  overAllocation: null,
});

describe('homeLimits', () => {
  it('has nothing to show without limits', () => {
    expect(homeLimits(limitsOf(null, []))).toBeNull();
  });

  it('shows the monthly total when there is one, whatever the category limits', () => {
    const total = limit(9, '4500.00', 3150);

    expect(homeLimits(limitsOf(total, [limit(1, '100.00', 200)]))).toEqual({ kind: 'total', limit: total });
  });

  it('otherwise shows the three category limits with the highest share used, highest first', () => {
    const shown = homeLimits(
      limitsOf(null, [
        limit(1, '200.00', 90),
        limit(2, '600.00', 610),
        limit(3, '150.00', 20),
        limit(4, '350.00', 280),
      ]),
    );

    expect(shown?.kind === 'categories' && shown.rows.map(({ id }) => id)).toEqual([2, 4, 1]);
  });
});

describe('homeLimitGap', () => {
  it('names what is left, or how far over, to the cent', () => {
    expect(homeLimitGap(limit(1, '4500.00', 3150.1))).toEqual({ isOver: false, gap: '1349.90' });
    expect(homeLimitGap(limit(1, '4500.00', 4620))).toEqual({ isOver: true, gap: '120.00' });
    expect(homeLimitGap(limit(1, '4500.00', 4500))).toEqual({ isOver: false, gap: '0.00' });
  });
});

describe('homeLimitDaysLeft', () => {
  const period = { timeZone: 'Europe/Berlin', startDate: '2026-09-01', endDate: '2026-09-30' };

  it('counts today as a day left', () => {
    expect(homeLimitDaysLeft(period, '2026-09-28')).toBe(3);
    expect(homeLimitDaysLeft(period, '2026-09-30')).toBe(1);
    expect(homeLimitDaysLeft(period, '2026-09-01')).toBe(30);
  });

  it('has no days without a period or outside it', () => {
    expect(homeLimitDaysLeft(null, '2026-09-28')).toBeNull();
    expect(homeLimitDaysLeft(period, '2026-10-01')).toBeNull();
    expect(homeLimitDaysLeft(period, '2026-08-31')).toBeNull();
  });
});
