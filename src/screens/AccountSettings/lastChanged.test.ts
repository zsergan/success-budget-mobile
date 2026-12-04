import { lastChangedLabel } from './lastChanged';

const NOW = Date.parse('2026-12-03T12:00:00.000Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const DAY = 86_400_000;

it.each([
  [ago(10_000), 'Last changed just now'],
  [ago(60_000), 'Last changed 1 minute ago'],
  [ago(5 * 3_600_000), 'Last changed 5 hours ago'],
  [ago(DAY + 1), 'Last changed yesterday'],
  [ago(12 * DAY), 'Last changed 12 days ago'],
  [ago(125 * DAY), 'Last changed 4 months ago'],
  [ago(800 * DAY), 'Last changed 2 years ago'],
])('reads %s as “%s”', (changedAt, label) => {
  expect(lastChangedLabel(changedAt, NOW)).toBe(label);
});

it('says nothing when the date is unknown', () => {
  expect(lastChangedLabel(null, NOW)).toBeNull();
  expect(lastChangedLabel(undefined, NOW)).toBeNull();
  expect(lastChangedLabel('not a date', NOW)).toBeNull();
});

it('never reads a clock running behind the server as the future', () => {
  expect(lastChangedLabel(new Date(NOW + 30_000).toISOString(), NOW)).toBe('Last changed just now');
});
