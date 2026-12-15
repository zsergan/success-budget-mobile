import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import type { SearchStatus } from './HistorySummary';
import HistorySummary from './HistorySummary';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
// The 393-pt design phone at the default text size.
jest.mock('@hooks/useLayout', () => {
  const { getLayout: layoutOf } = jest.requireActual('@shared/layout');
  return { __esModule: true, default: jest.fn(() => layoutOf({ width: 393, height: 852, fontScale: 1 })) };
});

const bar = (props: { search?: SearchStatus; income?: string | null; isLoading?: boolean }) => (
  <HistorySummary income={null} expense={null} isLoading={false} {...props} />
);
const renderBar = (props: Parameters<typeof bar>[0]) => render(bar(props));

const heightOf = (style: unknown) => {
  const { height, lineHeight, marginVertical = 0 } = StyleSheet.flatten(style as never);
  return (height ?? lineHeight) + 2 * Number(marginVertical);
};

describe('HistorySummary', () => {
  it.each<[string, SearchStatus]>([
    ['searching', { state: 'searching' }],
    ['found', { state: 'found', count: 3 }],
    ['failed', { state: 'failed' }],
  ])('keeps the search row at one height: %s', (_name, search) => {
    renderBar({ search });

    expect(heightOf(screen.getByTestId('search-status').props.style)).toBe(20);
  });

  it('has no search row while no search is sent, so the totals come first', () => {
    renderBar({});

    expect(screen.queryByTestId('search-status')).toBeNull();
  });

  it('starts 14 pt below the list top: 18 pt below the header rows with the list’s 4 pt', () => {
    renderBar({});

    expect(StyleSheet.flatten(screen.root.props.style).paddingTop).toBe(14);
  });

  it('gives a total the height of its placeholder, so neither shifts what is under it', () => {
    renderBar({ isLoading: true });
    const placeholder = heightOf(screen.getAllByTestId('total-placeholder')[0].props.style);

    screen.rerender(bar({ income: '12.00' }));

    expect(heightOf(screen.getByText(/12/).props.style)).toBe(placeholder);
    expect(heightOf(screen.getByText('—').props.style)).toBe(placeholder);
  });
});
