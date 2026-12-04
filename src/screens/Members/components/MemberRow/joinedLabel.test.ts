import { joinedLabel } from './joinedLabel';

const now = new Date(2026, 11, 3, 12);

it('gives the day and month this year, and the year before that', () => {
  expect(joinedLabel(new Date(2026, 2, 12, 9).toISOString(), now)).toBe('Joined 12 Mar');
  expect(joinedLabel(new Date(2025, 8, 2, 9).toISOString(), now)).toBe('Joined 2 Sep 2025');
});

it('says nothing when the server did not send a date', () => {
  expect(joinedLabel(undefined, now)).toBeNull();
  expect(joinedLabel(null, now)).toBeNull();
  expect(joinedLabel('not a date', now)).toBeNull();
});
