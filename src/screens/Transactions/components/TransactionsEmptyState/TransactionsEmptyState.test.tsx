import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TransactionModel } from '@api/models';
import { colorThemes } from '@shared/theme';
import type { DateRange } from '@shared/utils';

import TransactionsEmptyState from './TransactionsEmptyState';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

jest.useFakeTimers({ now: new Date(2026, 11, 10, 12) });

const { colors } = colorThemes.light;

const roleOf = (name: string) => {
  const { backgroundColor, borderWidth } = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
  if (backgroundColor === colors.accent) return 'primary';
  if (backgroundColor === colors.secondary) return 'secondary';

  return backgroundColor === 'transparent' && borderWidth === 1 ? 'tertiary' : 'other';
};

const latest = { date: '2026-10-24' } as TransactionModel;
const activeRange: DateRange = { from: new Date(2026, 6, 1), to: new Date(2026, 6, 14), preset: 'custom' };

describe('History empty period', () => {
  it('goes back to the current month by name and jumps to the latest record', () => {
    const onResetRange = jest.fn();
    const onJumpToLatest = jest.fn();

    render(
      <TransactionsEmptyState
        variant="filteredEmpty"
        latest={latest}
        activeRange={activeRange}
        onResetRange={onResetRange}
        onJumpToLatest={onJumpToLatest}
      />,
    );

    expect(roleOf('Back to December')).toBe('secondary');
    expect(roleOf('Jump to Oct 24, 2026')).toBe('tertiary');
    expect(screen.queryByText('Reset to this month')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Back to December' }));
    fireEvent.press(screen.getByRole('button', { name: 'Jump to Oct 24, 2026' }));

    expect(onResetRange).toHaveBeenCalledTimes(1);
    expect(onJumpToLatest).toHaveBeenCalledTimes(1);
  });

  it('offers only the outlined jump on the current month', () => {
    render(
      <TransactionsEmptyState
        variant="filteredEmpty"
        latest={latest}
        activeRange={activeRange}
        onJumpToLatest={jest.fn()}
      />,
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(roleOf('Jump to Oct 24, 2026')).toBe('tertiary');
  });
});

describe('History with no matches', () => {
  it('clears the filters with an outlined action', () => {
    const onClearFilters = jest.fn();

    render(
      <TransactionsEmptyState variant="noFilterMatches" activeRange={activeRange} onClearFilters={onClearFilters} />,
    );

    expect(roleOf('Clear filters')).toBe('tertiary');

    fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));

    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it('clears the search with an outlined action', () => {
    render(
      <TransactionsEmptyState
        variant="noSearchMatches"
        query="Lena"
        activeRange={activeRange}
        onClearSearch={jest.fn()}
      />,
    );

    expect(roleOf('Clear search')).toBe('tertiary');
  });

  it('keeps the first-run action primary', () => {
    render(<TransactionsEmptyState variant="trueEmpty" onAddTransaction={jest.fn()} />);

    expect(roleOf('Add transaction')).toBe('primary');
  });
});
