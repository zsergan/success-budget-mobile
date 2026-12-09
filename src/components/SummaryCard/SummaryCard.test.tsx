import * as ReactNative from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import SummaryCard from './SummaryCard';
import type { SummaryContent } from './summaryContent';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const content: SummaryContent = {
  net: '−$440.00',
  netTone: 'negative',
  netLabel: 'August net, −$440.00, income minus expenses',
  panels: [
    {
      label: 'Income',
      amount: '$3,100.00',
      amountLabel: 'Income, $3,100.00',
      change: {
        direction: null,
        text: 'No change',
        tone: 'neutral',
        accessibilityLabel: 'Income unchanged compared with July',
      },
    },
    {
      label: 'Expenses',
      amount: '$3,540.00',
      amountLabel: 'Expenses, $3,540.00',
      change: {
        direction: 'up',
        text: '$460.00 (15%)',
        tone: 'bad',
        accessibilityLabel: 'Expenses increased by $460.00, 15 percent, compared with July',
      },
    },
  ],
  footnote: 'Compared with July',
};

const renderCard = (props: Partial<React.ComponentProps<typeof SummaryCard>> = {}) =>
  render(<SummaryCard label="August net" content={content} isLoading={false} loadingLabel="Loading" {...props} />);

afterEach(() => jest.restoreAllMocks());

it('leads with the net as income minus expenses, then both totals and the compared dates once', () => {
  renderCard({ result: 'Spent $440.00 more than you earned' });

  expect(screen.getByText('August net')).toBeTruthy();
  expect(screen.getByLabelText('August net, −$440.00, income minus expenses')).toBeTruthy();
  expect(screen.getByText('Income − expenses')).toBeTruthy();
  expect(screen.getByText('Spent $440.00 more than you earned')).toBeTruthy();
  expect(screen.getByText('$460.00 (15%)')).toBeTruthy();
  expect(screen.getByLabelText('Expenses increased by $460.00, 15 percent, compared with July')).toBeTruthy();
  expect(screen.getByLabelText('Income unchanged compared with July')).toBeTruthy();
  expect(screen.getAllByText(/Compared with/)).toHaveLength(1);
  expect(screen.queryByText(/[+]|Surplus|Deficit/)).toBeNull();
});

it('draws no result line unless the caller has one', () => {
  renderCard();

  expect(screen.queryByText(/Saved|Spent/)).toBeNull();
});

it('stacks the totals and lets them wrap under large text', () => {
  jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue({ width: 375, height: 667, scale: 2, fontScale: 2 });
  renderCard();

  expect(ReactNative.StyleSheet.flatten(screen.getByTestId('summary-panels').props.style)).toMatchObject({
    flexDirection: 'column',
  });
  expect(screen.getByText('$3,540.00').props.numberOfLines).toBeUndefined();
});

it('keeps its shape while loading and offers Retry after a failure', () => {
  const onRetry = jest.fn();
  const { rerender } = renderCard({ content: null, isLoading: true, loadingLabel: 'Loading the month' });

  expect(screen.getByLabelText('Loading the month')).toBeTruthy();
  expect(screen.queryByText('Income − expenses')).toBeNull();

  rerender(
    <SummaryCard
      label="August net"
      content={null}
      isLoading={false}
      loadingLabel="Loading the month"
      error={{ text: 'Couldn’t load the totals', onRetry }}
    />,
  );
  fireEvent.press(screen.getByRole('button', { name: 'Retry: Couldn’t load the totals' }));

  expect(onRetry).toHaveBeenCalledTimes(1);
});
