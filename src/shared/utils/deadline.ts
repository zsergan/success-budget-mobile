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

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (value: number) => String(value).padStart(2, '0');

// Hermes splits a long zone name over several parts, so it is read from the formatted text: "12/10/2026, Central…".
const zoneNameOf = (date: Date, timeZone: string) => {
  try {
    const text = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'long' }).format(date);
    return text.split(', ').pop() || timeZone;
  } catch {
    return timeZone;
  }
};

// A server timestamp as the device's zone reads it, with the zone named, so the deadline is never a guess:
// "Thu, 10 Dec 2026 · 18:42" and "Central Standard Time (UTC−6)". The wall clock comes from the zone's offset, as
// Hermes leaves the hour and minute parts of a full date format empty.
export const formatDeadline = (iso: string, timeZone = getDeviceTimeZone()) => {
  const date = new Date(iso);
  const minutes = offsetMinutes(date, timeZone);
  const local = new Date(date.getTime() + minutes * 60_000);
  const zoneName = zoneNameOf(date, timeZone);
  const offset = formatUtcOffset(minutes);

  return {
    when:
      `${WEEKDAYS[local.getUTCDay()]}, ${local.getUTCDate()} ${MONTHS[local.getUTCMonth()]} ${local.getUTCFullYear()}` +
      ` · ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`,
    zone: zoneName === offset || /^GMT|^UTC/.test(zoneName) ? offset : `${zoneName} (${offset})`,
  };
};

// A wait the server asked for, as "m:ss".
export const formatWait = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
