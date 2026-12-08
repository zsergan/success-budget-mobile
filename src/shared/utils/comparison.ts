import type { Money, StatisticsChange, StatisticsPeriod, StatisticsPreviousPeriod } from '@api/dto';

const MINUS = '−';

// YYYY-MM-DD read as that calendar day on the device, not as UTC midnight.
export const parseDateKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);

  return new Date(year, month - 1, day);
};

const monthShort = (date: Date) => date.toLocaleString('en-US', { month: 'short' });
const monthLong = (date: Date) => date.toLocaleString('en-US', { month: 'long' });

export const formatDayRange = (start: Date, end: Date, withYear: boolean) => {
  const year = withYear ? ` ${end.getFullYear()}` : '';

  if (start.getTime() === end.getTime()) return `${start.getDate()} ${monthShort(start)}${year}`;
  if (start.getFullYear() !== end.getFullYear()) {
    return `${start.getDate()} ${monthShort(start)} ${start.getFullYear()} – ${end.getDate()} ${monthShort(end)} ${end.getFullYear()}`;
  }
  if (start.getMonth() === end.getMonth()) return `${start.getDate()}–${end.getDate()} ${monthShort(end)}${year}`;

  return `${start.getDate()} ${monthShort(start)} – ${end.getDate()} ${monthShort(end)}${year}`;
};

// "July" for a whole month, "2025" for a whole year, otherwise the compared days, as the server cut them.
export const formatComparedPeriod = (
  period: Pick<StatisticsPeriod, 'type' | 'start_date'>,
  previous: Pick<StatisticsPreviousPeriod, 'start_date' | 'end_date' | 'actual_end_date'>,
) => {
  const start = parseDateKey(previous.start_date);
  const isWhole = previous.actual_end_date === previous.end_date;
  const end = parseDateKey(previous.actual_end_date);
  const periodYear = parseDateKey(period.start_date).getFullYear();
  const isOtherYear = start.getFullYear() !== periodYear || end.getFullYear() !== periodYear;

  if (isWhole && period.type === 'year') return `${start.getFullYear()}`;
  if (isWhole && period.type === 'month') {
    return isOtherYear ? `${monthLong(start)} ${start.getFullYear()}` : monthLong(start);
  }

  return formatDayRange(start, end, isOtherYear);
};

export const formatComparisonLabel = (...args: Parameters<typeof formatComparedPeriod>) =>
  `vs ${formatComparedPeriod(...args)}`;

export type ChangeTone = 'good' | 'bad' | 'neutral';

export interface ChangeSummary {
  // The numeric direction of the change; null when the amounts are equal.
  direction: 'up' | 'down' | null;
  // The change in money, unsigned and exact as the server sent it.
  amount: Money;
  // "12%" or "<1%"; null with no change or no base to take a share of.
  percent: string | null;
  // What the change means: more income is good, more expense is bad.
  tone: ChangeTone;
}

// One arrow carries the direction, so the money and the share are magnitudes. A zero base has no percent, and the
// direction comes from the money itself, never from a rounded share.
export const describeChange = ({ delta, percent }: StatisticsChange, kind: 'income' | 'expense'): ChangeSummary => {
  const text = delta.trim();
  const amount = text.replace(/^[-+]/, '');
  if (!/[1-9]/.test(amount)) return { direction: null, amount, percent: null, tone: 'neutral' };

  const direction = text.startsWith('-') ? 'down' : 'up';
  const share = percent === null ? null : Math.abs(percent);

  return {
    direction,
    amount,
    percent: share === null ? null : share < 1 ? '<1%' : `${Math.round(share)}%`,
    tone: (kind === 'income') === (direction === 'up') ? 'good' : 'bad',
  };
};

// Income going up is good and expense going up is bad; a zero base has no percent at all.
export const formatChange = (
  change: StatisticsChange,
  direction: 'income' | 'expense',
): { text: string; tone: ChangeTone; hasPercent: boolean } => {
  if (change.percent === null) return { text: 'No comparison', tone: 'neutral', hasPercent: false };

  const rounded = Math.round(change.percent);
  if (rounded === 0) return { text: '0%', tone: 'neutral', hasPercent: true };

  const isUp = rounded > 0;
  const isGood = direction === 'income' ? isUp : !isUp;

  return { text: `${isUp ? '+' : MINUS}${Math.abs(rounded)}%`, tone: isGood ? 'good' : 'bad', hasPercent: true };
};
