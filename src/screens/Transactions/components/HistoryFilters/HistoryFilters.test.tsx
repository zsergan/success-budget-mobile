import { StyleSheet } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import HistoryFilters from './HistoryFilters';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const TARGET = 44;

const renderFilters = (filterCount: number, periodLabel = 'December 2026') => {
  const handlers = { onOpenPeriod: jest.fn(), onOpenFilters: jest.fn() };
  render(<HistoryFilters periodLabel={periodLabel} isPeriodSet={false} filterCount={filterCount} {...handlers} />);

  return handlers;
};

// The box in the chip row that holds a chip: the row's own child.
const slotOf = (node: ReactTestInstance) => {
  let current = node;
  while (current.parent && current.parent !== screen.root) current = current.parent;
  return current;
};

describe('HistoryFilters', () => {
  it('names the filters that are on and opens one sheet for them', () => {
    const handlers = renderFilters(0);

    fireEvent.press(screen.getByRole('button', { name: 'Filters, none active' }));
    expect(handlers.onOpenFilters).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('filter-chip-count')).toBeNull();

    screen.rerender(<HistoryFilters periodLabel="December 2026" isPeriodSet={false} filterCount={2} {...handlers} />);

    expect(screen.getByRole('button', { name: 'Filters, 2 active' })).toBeTruthy();
    expect(within(screen.getByTestId('filter-chip-count')).getByText('2')).toBeTruthy();
  });

  it('opens the period from its own chip, with no ✕ on either chip', () => {
    const handlers = renderFilters(1);

    fireEvent.press(screen.getByRole('button', { name: 'December 2026. Change period' }));

    expect(handlers.onOpenPeriod).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenFilters).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  it('keeps both chips on one row: the period gives way and truncates, Filters keeps its size', () => {
    renderFilters(2, '12 Aug 2026 – 29 Aug 2026');
    const period = screen.getByRole('button', { name: /Change period$/ });
    const filters = screen.getByRole('button', { name: 'Filters, 2 active' });
    const row = screen.root;

    expect(StyleSheet.flatten(row.props.style).flexWrap ?? 'nowrap').toBe('nowrap');
    expect(StyleSheet.flatten(slotOf(period).props.style)).toMatchObject({ flexShrink: 1, minWidth: 0 });
    expect(StyleSheet.flatten(slotOf(filters).props.style).flexShrink).toBe(0);
    expect(within(period).getByText('12 Aug 2026 – 29 Aug 2026').props.numberOfLines).toBe(1);
    for (const chip of [period, filters]) {
      expect(StyleSheet.flatten(chip.props.style).minHeight).toBeGreaterThanOrEqual(TARGET);
    }
  });
});
