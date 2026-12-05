import type { StatisticsChange, StatisticsPeriod, StatisticsPreviousPeriod } from '@api/dto';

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

// "vs July" against a whole month, "vs 2025" against a whole year, otherwise the compared days.
export const formatComparisonLabel = (
  period: Pick<StatisticsPeriod, 'type' | 'start_date'>,
  previous: Pick<StatisticsPreviousPeriod, 'start_date' | 'end_date' | 'actual_end_date'>,
) => {
  const start = parseDateKey(previous.start_date);
  const isWhole = previous.actual_end_date === previous.end_date;
  const end = parseDateKey(previous.actual_end_date);
  const periodYear = parseDateKey(period.start_date).getFullYear();
  const isOtherYear = start.getFullYear() !== periodYear || end.getFullYear() !== periodYear;

  if (isWhole && period.type === 'year') return `vs ${start.getFullYear()}`;
  if (isWhole && period.type === 'month') {
    return isOtherYear ? `vs ${monthLong(start)} ${start.getFullYear()}` : `vs ${monthLong(start)}`;
  }

  return `vs ${formatDayRange(start, end, isOtherYear)}`;
};

export type ChangeTone = 'good' | 'bad' | 'neutral';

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
