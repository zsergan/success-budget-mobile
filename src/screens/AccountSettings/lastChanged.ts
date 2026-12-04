const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} ago`;

// The server's record of the last change or reset; unknown stays unsaid rather than guessed.
export const lastChangedLabel = (changedAt: string | null | undefined, now: number) => {
  const at = changedAt ? Date.parse(changedAt) : NaN;
  if (Number.isNaN(at)) return null;

  const elapsed = Math.max(0, now - at);
  const days = Math.floor(elapsed / DAY);

  if (elapsed < MINUTE) return 'Last changed just now';
  if (elapsed < HOUR) return `Last changed ${plural(Math.floor(elapsed / MINUTE), 'minute')}`;
  if (elapsed < DAY) return `Last changed ${plural(Math.floor(elapsed / HOUR), 'hour')}`;
  if (days === 1) return 'Last changed yesterday';
  if (days < 30) return `Last changed ${plural(days, 'day')}`;
  if (days < 365) return `Last changed ${plural(Math.floor(days / 30), 'month')}`;

  return `Last changed ${plural(Math.floor(days / 365), 'year')}`;
};
