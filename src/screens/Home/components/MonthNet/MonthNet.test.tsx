import { render, screen } from '@testing-library/react-native';

import type { StatisticsSummary } from '@api/dto';
import { STATS_FIXTURES } from '@screens/Stats/fixtures/statsFixtures';

import MonthNet from './MonthNet';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const summaryOf = (income: string, expense: string, net: string, count: number): StatisticsSummary => ({
  ...STATS_FIXTURES.month.summary,
  income: { amount: income, count: 0 },
  expense: { amount: expense, count: 0 },
  net,
  transactions_count: count,
});

const renderNet = (summary: StatisticsSummary | undefined, isHidden = false) =>
  render(
    <MonthNet
      monthName="October"
      summary={summary}
      isLoading={false}
      hasError={false}
      currencyCode="USD"
      isHidden={isHidden}
      onRetry={() => {}}
    />,
  );

it.each([
  ['a surplus', summaryOf('4200.00', '3150.00', '1050.00', 12), '$1 050.00', 'Saved 25% of income'],
  [
    'a month of expenses only',
    summaryOf('0.00', '2140.00', '-2140.00', 4),
    '−$2 140.00',
    'Spent $2\u00a0140.00 more than you earned',
  ],
  [
    'income and expenses that cancel out',
    summaryOf('1200.00', '1200.00', '0.00', 2),
    '$0.00',
    'Spent exactly what you earned',
  ],
])('states %s once, in words under the net', (_case, summary, net, result) => {
  renderNet(summary);

  expect(screen.getByText(net)).toBeTruthy();
  expect(screen.getByText(result)).toBeTruthy();
  expect(screen.getByText('Income')).toBeTruthy();
  expect(screen.getByText('Expenses')).toBeTruthy();
  expect(screen.queryByText(/Surplus|Deficit|Balanced/)).toBeNull();
});

it('gives a month with no transactions zero totals and no result line', () => {
  renderNet(summaryOf('0.00', '0.00', '0.00', 0));

  expect(screen.getAllByText('$0.00')).toHaveLength(3);
  expect(screen.queryByText(/Saved|Spent/)).toBeNull();
});

it('keeps the minus of a hidden net and masks both totals', () => {
  renderNet(summaryOf('0.00', '2140.00', '-2140.00', 4), true);

  expect(screen.getByText('−$••••')).toBeTruthy();
  expect(screen.getAllByText('$••••')).toHaveLength(2);
  expect(screen.getByText('Spent more than you earned')).toBeTruthy();
  expect(screen.queryByText(/2[ ,]?140/)).toBeNull();
});

it('shows each total against the previous month with one arrow, and nothing without one', () => {
  const summary: StatisticsSummary = {
    ...summaryOf('3100.00', '3540.00', '-440.00', 9),
    period: { ...STATS_FIXTURES.month.summary.period, type: 'month', start_date: '2026-08-01' },
    previous: {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      actual_end_date: '2026-07-31',
      income: { amount: '3100.00', count: 1 },
      expense: { amount: '3080.00', count: 8 },
      net: '20.00',
      transactions_count: 9,
    },
    change: {
      income: { delta: '0.00', percent: 0 },
      expense: { delta: '460.00', percent: 14.9 },
      net: { delta: '-460.00', percent: null },
    },
  };
  const { rerender } = renderNet(summary, true);

  expect(screen.getByText('No change')).toBeTruthy();
  expect(screen.getByText('$•••• (15%)')).toBeTruthy();
  expect(screen.getByLabelText('Expenses increased by a hidden amount, 15 percent, compared with July')).toBeTruthy();
  expect(screen.getAllByText('Compared with July')).toHaveLength(1);
  expect(screen.queryByText(/460/)).toBeNull();

  rerender(
    <MonthNet
      monthName="August"
      summary={{ ...summary, previous: null, change: null }}
      isLoading={false}
      hasError={false}
      currencyCode="USD"
      isHidden={false}
      onRetry={() => {}}
    />,
  );

  expect(screen.queryByText(/%\)$|No change/)).toBeNull();
  expect(screen.queryByText(/^Compared with/)).toBeNull();
});
