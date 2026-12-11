import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import type { SpaceMember } from '@api/dto';
import { colorThemes } from '@shared/theme';
import { buildAssignmentOptions } from './assignmentOptions';
import AssignmentPicker from './AssignmentPicker';

const member = (userId: number, name: string): SpaceMember => ({
  type: 'member',
  id: userId + 100,
  user_id: userId,
  name,
  email: `${name}@example.com`,
  role: 'member',
  can_remove: true,
});

const options = buildAssignmentOptions({
  members: [member(7, 'Anna'), member(31, 'Lena')],
  self: { id: 7, name: 'Anna' },
  saved: null,
});

// The pill is the first host view above the label that draws a border.
const pillOf = (name: string) => {
  let node = screen.getByText(name).parent;
  while (node && !(typeof node.type === 'string' && StyleSheet.flatten(node.props.style)?.borderWidth)) {
    node = node.parent;
  }

  return StyleSheet.flatten(node!.props.style);
};

it('marks the pick with the solid text fill, never the transaction type’s colour', () => {
  const { colors } = colorThemes.light;
  render(
    <AssignmentPicker
      load="ready"
      options={options}
      selected={{ kind: 'member', userId: 31 }}
      authorNote="You’re the author"
      selfId={7}
      onSelect={jest.fn()}
      onRetry={jest.fn()}
    />,
  );

  expect(screen.getByRole('radio', { name: 'Lena' }).props.accessibilityState).toMatchObject({ selected: true });
  expect(pillOf('Lena')).toMatchObject({ minHeight: 40, backgroundColor: colors.text, borderColor: colors.text });
  expect(pillOf('Whole space').backgroundColor).toBeUndefined();
  expect(pillOf('Whole space').borderColor).toBe(colors.hairline);
});
