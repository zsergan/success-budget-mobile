import { getDeviceTimeZone } from './timeZone';

type Parts = Record<string, string>;

const partsOf = (date: Date, options: Intl.DateTimeFormatOptions): Parts =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-US', options).formatToParts(date).map(({ type, value }) => [type, value]),
  );

// Minutes east of UTC that the zone keeps at that instant.
const offsetMinutes = (date: Date, timeZone: string) => {
  const p = partsOf(date, {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  });
  const local = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute));

  return Math.round((local - Math.floor(date.getTime() / 60_000) * 60_000) / 60_000);
};

export const formatUtcOffset = (minutes: number) => {
  if (minutes === 0) return 'UTC';

  const sign = minutes > 0 ? '+' : '−';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;

  return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
};

// A server timestamp as the device's zone reads it, with the zone named, so the deadline is never a guess:
// "Thu, 10 Dec 2026 · 18:42" and "Central Standard Time (UTC−6)".
export const formatDeadline = (iso: string, timeZone = getDeviceTimeZone()) => {
  const date = new Date(iso);
  const p = partsOf(date, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const zoneName = partsOf(date, { timeZone, timeZoneName: 'long' }).timeZoneName ?? timeZone;
  const offset = formatUtcOffset(offsetMinutes(date, timeZone));

  return {
    when: `${p.weekday}, ${p.day} ${p.month} ${p.year} · ${p.hour}:${p.minute}`,
    zone: zoneName === offset || /^GMT|^UTC/.test(zoneName) ? offset : `${zoneName} (${offset})`,
  };
};

// A wait the server asked for, as "m:ss".
export const formatWait = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
