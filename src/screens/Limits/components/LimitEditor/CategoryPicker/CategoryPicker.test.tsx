import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { CategoryModel } from '@api/models';
import { colorThemes } from '@shared/theme';

import CategoryPicker from './CategoryPicker';

const category = (id: number, name: string): CategoryModel =>
  ({ id, name, icon: 'grocery', color: 'amber' }) as CategoryModel;

const CATEGORIES = [category(1, 'Grocery'), category(2, 'Transport'), category(3, 'Rent')];

const boxOf = (name: string) => {
  const tile = screen.getByRole('button', { name });
  const [box] = tile.findAll((node) => typeof node.type === 'string' && node !== tile && !!node.props.style);

  return StyleSheet.flatten(box.props.style);
};

it('rings a selected tile in the text colour with a check, never amber', () => {
  const { colors } = colorThemes.light;
  const onToggle = jest.fn();
  render(
    <CategoryPicker
      categories={CATEGORIES}
      categoryIds={[1]}
      claimedElsewhere={new Set([3])}
      isGroup
      onToggleCategory={onToggle}
    />,
  );

  expect(screen.getByRole('button', { name: 'Grocery' }).props.accessibilityState).toMatchObject({ selected: true });
  expect(boxOf('Grocery')).toMatchObject({ borderWidth: 2, borderColor: colors.text });
  expect(boxOf('Transport').borderColor).not.toBe(colors.text);
  expect(JSON.stringify(screen.toJSON())).not.toContain(colors.accent);

  fireEvent.press(screen.getByRole('button', { name: 'Transport' }));
  fireEvent.press(screen.getByRole('button', { name: 'Rent' }));

  expect(onToggle.mock.calls).toEqual([[2]]);
  expect(screen.getByRole('button', { name: 'Rent' }).props.accessibilityState).toMatchObject({ disabled: true });
});
