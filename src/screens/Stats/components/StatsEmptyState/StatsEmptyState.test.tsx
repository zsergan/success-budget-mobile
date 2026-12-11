import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Icon from '@components/Icon/Icon';
import { colorThemes } from '@shared/theme';

import StatsEmptyState from './StatsEmptyState';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

jest.useFakeTimers({ now: new Date(2026, 8, 28, 12) });

const { colors } = colorThemes.light;

const roleOf = (name: string) => {
  const { backgroundColor, borderWidth } = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
  if (backgroundColor === colors.accent) return 'primary';
  if (backgroundColor === colors.secondary) return 'secondary';

  return backgroundColor === 'transparent' && borderWidth === 1 ? 'tertiary' : 'other';
};

const emptyPeriod = {
  variant: 'emptyPeriod',
  rangeLabel: '1–14 Jul 2026',
  isCurrentMonth: false,
  lastTransactionDate: '2026-08-29',
  onOpenLastMonth: jest.fn(),
} as const;

describe('Stats empty period', () => {
  it('goes back to the current month by name and jumps to the latest month', () => {
    const onReset = jest.fn();
    const onOpenLastMonth = jest.fn();

    render(<StatsEmptyState {...emptyPeriod} onReset={onReset} onOpenLastMonth={onOpenLastMonth} />);

    expect(roleOf('Back to September')).toBe('secondary');
    expect(roleOf('Jump to Aug 2026')).toBe('tertiary');
    expect(screen.queryByText('Reset filters')).toBeNull();
    expect(screen.UNSAFE_queryAllByType(Icon).map((icon) => icon.props.name)).toEqual(['calendar']);

    fireEvent.press(screen.getByRole('button', { name: 'Back to September' }));
    fireEvent.press(screen.getByRole('button', { name: 'Jump to Aug 2026' }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onOpenLastMonth).toHaveBeenCalledTimes(1);
  });

  it('offers only the outlined jump on the current month', () => {
    render(<StatsEmptyState {...emptyPeriod} rangeLabel="September 2026" isCurrentMonth />);

    expect(screen.getByText('Nothing this month yet')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(roleOf('Jump to Aug 2026')).toBe('tertiary');
  });
});

describe('Stats future period', () => {
  it('goes back to the current month by name', () => {
    const onReset = jest.fn();

    render(<StatsEmptyState variant="future" rangeLabel="Oct 2026" onReset={onReset} />);

    expect(roleOf('Back to September')).toBe('secondary');

    fireEvent.press(screen.getByRole('button', { name: 'Back to September' }));

    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

describe('Stats first run', () => {
  it('keeps Add transaction primary', () => {
    render(<StatsEmptyState variant="noHistory" onAddTransaction={jest.fn()} />);

    expect(roleOf('Add transaction')).toBe('primary');
  });
});
