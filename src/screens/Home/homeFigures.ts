import type { AssignmentBreakdownItem, StatisticsBreakdown, StatisticsSummary } from '@api/dto';
import type { LimitModel, LimitsModel } from '@api/models';
import type { ChangeTone } from '@shared/utils';
import {
  daysBetween,
  deviceToday,
  formatChange,
  formatComparisonLabel,
  formatMoneyAmount,
  toCents,
  withCurrencySymbol,
} from '@shared/utils';

export const HOME_ASSIGNMENT_ROWS = 5;
export const HOME_TOP_CATEGORIES = 3;
export const HOME_CATEGORY_LIMITS = 3;

const HIDDEN = '••••';
const MINUS = '−';

// Hidden amounts keep their currency and, for a net, its sign: the bars and labels around them stay.
export const homeMoney = (amount: string, currencyCode: string | undefined, isHidden: boolean) =>
  isHidden ? withCurrencySymbol(HIDDEN, currencyCode) : formatMoneyAmount(amount, currencyCode);

// A surplus needs no sign beside its colour; a deficit keeps its minus, hidden or not.
// An amount inside wrapping text: its digit groups stay on one line under large text.
export const homeMoneyInline = (amount: string, currencyCode: string | undefined, isHidden: boolean) =>
  homeMoney(amount, currencyCode, isHidden).replace(/ /g, '\u00a0');

export const homeNet = (amount: string, currencyCode: string | undefined, isHidden: boolean) => {
  const sign = toCents(amount) < 0 ? MINUS : '';

  return `${sign}${homeMoney(amount.trim().replace(/^-/, ''), currencyCode, isHidden)}`;
};

// The month's verdict in words; a month with no transactions has none.
export const homeResultLine = (summary: StatisticsSummary, currencyCode: string | undefined, isHidden: boolean) => {
  if (summary.transactions_count === 0) return null;

  const net = toCents(summary.net);
  if (net === 0) return 'Spent exactly what you earned';
  if (net < 0) {
    return isHidden
      ? 'Spent more than you earned'
      : `Spent ${homeMoneyInline(summary.net.trim().replace(/^-/, ''), currencyCode, false)} more than you earned`;
  }

  const saved = Math.round((net / toCents(summary.income.amount)) * 100);
  return saved < 1 ? 'Saved less than 1% of income' : `Saved ${saved}% of income`;
};

export interface HomeChange {
  text: string;
  tone: ChangeTone;
  label: string;
}

// Against the previous month, as Stats compares it; nothing without a previous month or with a zero base.
export const homeChange = (summary: StatisticsSummary, direction: 'income' | 'expense'): HomeChange | null => {
  if (!summary.previous || !summary.change) return null;

  const change = formatChange(summary.change[direction], direction);
  if (!change.hasPercent) return null;

  return { text: change.text, tone: change.tone, label: formatComparisonLabel(summary.period, summary.previous) };
};

const byAmount = (a: { amount: string }, b: { amount: string }) => Number(b.amount) - Number(a.amount);

// Home shows a few groups: the whole space and nobody always, as their own rows however small, then the largest
// people; the rest are a tap away in Stats. Other is unfolded, since its people are rows like any other here.
export const homeAssignmentRows = (
  { primary_items, other }: StatisticsBreakdown['by_assignment'],
  limit = HOME_ASSIGNMENT_ROWS,
) => {
  const all = [...primary_items, ...(other?.children ?? [])].sort(byAmount);
  const special = all.filter(({ kind }) => kind === 'space' || kind === 'unassigned');
  const people = all.filter((item) => !special.includes(item));
  const rows: AssignmentBreakdownItem[] = [...special, ...people.slice(0, Math.max(0, limit - special.length))].sort(
    byAmount,
  );

  return { rows, total: all.length, hidden: all.length - rows.length };
};

export type HomeLimits = { kind: 'total'; limit: LimitModel } | { kind: 'categories'; rows: LimitModel[] };

// The monthly total when there is one, otherwise the category limits nearest to (or furthest past) their amount.
export const homeLimits = ({ total, categoryLimits }: LimitsModel): HomeLimits | null => {
  if (total) return { kind: 'total', limit: total };
  if (categoryLimits.length === 0) return null;

  const rows = [...categoryLimits].sort((a, b) => b.inPercent - a.inPercent).slice(0, HOME_CATEGORY_LIMITS);
  return { kind: 'categories', rows };
};

// What is left of a limit, or how far past it the month is, as a money string.
export const homeLimitGap = ({ amount, spent }: LimitModel) => {
  const gap = toCents(amount) - Math.round(spent * 100);

  return { isOver: gap < 0, gap: (Math.abs(gap) / 100).toFixed(2) };
};

// Today counts as a day left; nothing when the limits' month is not the one the device is in.
export const homeLimitDaysLeft = (period: LimitsModel['period'], today = deviceToday()) => {
  if (!period) return null;

  const days = daysBetween(today, period.endDate) + 1;
  return days >= 1 && today >= period.startDate ? days : null;
};
