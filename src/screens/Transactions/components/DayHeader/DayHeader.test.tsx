import { StyleSheet } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { render, screen } from '@testing-library/react-native';

import useLayout from '@hooks/useLayout';
import { getLayout } from '@shared/layout';
import { colorThemes } from '@shared/theme';
import DayHeader from './DayHeader';

jest.mock('@hooks/useLayout', () => {
  const { getLayout: layoutOf } = jest.requireActual('@shared/layout');
  return { __esModule: true, default: jest.fn(() => layoutOf({ width: 393, height: 852, fontScale: 1 })) };
});

const mockedLayout = jest.mocked(useLayout);

// The nearest host view around a text.
const boxOf = (text: string) => {
  let node: ReactTestInstance | null = screen.getByText(text).parent;
  while (node && typeof node.type !== 'string') node = node.parent;
  return node!;
};

const renderHeader = (total: string | null = '-30.00') =>
  render(<DayHeader name="Yesterday" detail="Thu, Dec 10" total={total} currencyCode="USD" />);

describe('DayHeader', () => {
  afterEach(() => mockedLayout.mockImplementation(() => getLayout({ width: 393, height: 852, fontScale: 1 })));

  it('names the day and its date, with its net on the right in the text colour and never a plus', () => {
    renderHeader('3135.80');

    expect(screen.getByRole('header')).toBeTruthy();
    expect(boxOf('Thu, Dec 10')).toBe(boxOf('Yesterday'));
    expect(screen.getByText('$3 135.80')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('$3 135.80').props.style).color).toBe(colorThemes.light.colors.text);
  });

  it('leaves the net out when the server sent none', () => {
    renderHeader(null);

    expect(screen.queryByText(/\$/)).toBeNull();
  });

  it('gives the date a line of its own under large text and lets the net drop below the name', () => {
    mockedLayout.mockImplementation(() => getLayout({ width: 375, height: 667, fontScale: 2.35 }));
    renderHeader();

    expect(boxOf('Thu, Dec 10')).not.toBe(boxOf('Yesterday'));
    expect(StyleSheet.flatten(boxOf('Yesterday').props.style)).toMatchObject({ flexWrap: 'wrap' });
    expect(screen.getByText('Thu, Dec 10').props.children).toBe('Thu, Dec 10');
  });
});
