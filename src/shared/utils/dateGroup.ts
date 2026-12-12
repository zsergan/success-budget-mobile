import type { TransactionModel } from '@api/models';
import type { CalendarDate } from './calendarDate';
import { calendarYear, deviceToday, formatCalendarDate, shiftDays } from './calendarDate';

export interface DayHeading {
  // "Today", "Yesterday" or the weekday: "Thu".
  name: string;
  // The date beside it: "Sat, Aug 29" after Today and Yesterday, else "Aug 27", with the year when it is not this one.
  detail: string;
}

export interface DayGroup extends DayHeading {
  // The records' stored date, so two days never merge over an equal heading.
  key: CalendarDate;
  items: TransactionModel[];
}

export const formatDayHeading = (date: CalendarDate, now: CalendarDate = deviceToday()): DayHeading => {
  const weekday = formatCalendarDate(date, { weekday: 'short' });
  const day = formatCalendarDate(date, {
    day: 'numeric',
    month: 'short',
    ...(calendarYear(date) !== calendarYear(now) && { year: 'numeric' }),
  });

  if (date === now) return { name: 'Today', detail: `${weekday}, ${day}` };
  if (date === shiftDays(now, -1)) return { name: 'Yesterday', detail: `${weekday}, ${day}` };
  return { name: weekday, detail: day };
};

// Rows of one date stay together in list order, wherever a page boundary fell; the order is the server's.
export const groupRowsByDay = (
  transactions: TransactionModel[],
  { today = deviceToday() }: { today?: CalendarDate } = {},
): DayGroup[] => {
  const groups = new Map<CalendarDate, DayGroup>();

  transactions.forEach((transaction) => {
    const key = transaction.date;
    const group = groups.get(key);

    if (group) group.items.push(transaction);
    else groups.set(key, { key, ...formatDayHeading(key, today), items: [transaction] });
  });

  return [...groups.values()];
};
