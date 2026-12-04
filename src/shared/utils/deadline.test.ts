import { formatDeadline, formatUtcOffset } from './deadline';

describe('formatDeadline', () => {
  it('shows the instant in the given zone, with the zone and its offset at that date', () => {
    expect(formatDeadline('2026-12-11T00:42:00.000Z', 'America/Chicago')).toEqual({
      when: 'Thu, 10 Dec 2026 · 18:42',
      zone: 'Central Standard Time (UTC−6)',
    });
  });

  it('follows daylight saving at the deadline, not today', () => {
    expect(formatDeadline('2026-07-01T12:00:00.000Z', 'Europe/Berlin').zone).toBe(
      'Central European Summer Time (UTC+2)',
    );
  });

  it('keeps fractional offsets and UTC itself', () => {
    expect(formatDeadline('2026-12-10T10:15:00.000Z', 'Asia/Kolkata').zone).toMatch(/\(UTC\+5:30\)$/);
    expect(formatDeadline('2026-12-10T10:15:00.000Z', 'UTC')).toEqual({
      when: 'Thu, 10 Dec 2026 · 10:15',
      zone: 'Coordinated Universal Time (UTC)',
    });
  });
});

it('writes offsets with a real minus sign', () => {
  expect(formatUtcOffset(-360)).toBe('UTC−6');
  expect(formatUtcOffset(345)).toBe('UTC+5:45');
});
