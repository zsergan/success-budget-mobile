import { categoriesLabel, memberCountLabel } from './memberCountLabel';

it('names one member as only you and counts the rest', () => {
  expect(memberCountLabel({ member_count: 1 })).toBe('Only you');
  expect(memberCountLabel({ member_count: 3 })).toBe('3 people');
  expect(memberCountLabel({} as never)).toBe('count unavailable');
});

it('never shows zero categories for a list that has not loaded', () => {
  expect(categoriesLabel(undefined, true)).toBe('Loading…');
  expect(categoriesLabel(undefined, false)).toBe('Count unavailable');
  expect(categoriesLabel({ active: 0, archived: 0 }, false)).toBe('0 active · 0 archived');
});
