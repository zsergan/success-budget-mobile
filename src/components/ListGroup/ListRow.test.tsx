import { render, screen } from '@testing-library/react-native';

import ListRow from './ListRow';

let mockFontScale = 1;
jest.mock(
  '@hooks/useLayout',
  () => () => jest.requireActual('@shared/layout').getLayout({ width: 393, height: 852, fontScale: mockFontScale }),
);

const withFontScale = (fontScale: number) => {
  mockFontScale = fontScale;
};

afterEach(() => withFontScale(1));

it('keeps an address on one line, shortened in the middle', () => {
  render(<ListRow label="Zakhar" sub="zakhar.kovalenko@example.com" isSubAddress />);

  const sub = screen.getByText('zakhar.kovalenko@example.com');
  expect(sub.props.numberOfLines).toBe(1);
  expect(sub.props.ellipsizeMode).toBe('middle');
});

it('puts the value beside the label, and under it at accessibility sizes', () => {
  withFontScale(1);
  const { rerender } = render(<ListRow label="Name" value="Zakhar Kovalenko" />);
  expect(screen.getByText('Zakhar Kovalenko').props.numberOfLines).toBe(1);

  withFontScale(3);
  rerender(<ListRow label="Name" value="Zakhar Kovalenko" />);
  expect(screen.getByText('Zakhar Kovalenko').props.numberOfLines).toBeUndefined();
  expect(screen.getByText('Name').parent?.parent).toBe(screen.getByText('Zakhar Kovalenko').parent?.parent);
});
