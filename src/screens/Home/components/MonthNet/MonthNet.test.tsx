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
  ['a surplus', summaryOf('4200.00', '3150.00', '1050.00', 12), 'Surplus'],
  ['a month of expenses only', summaryOf('0.00', '2140.00', '-2140.00', 4), 'Deficit'],
  ['income and expenses that cancel out', summaryOf('1200.00', '1200.00', '0.00', 2), 'Balanced'],
])('names %s', (_case, summary, verdict) => {
  renderNet(summary);

  expect(screen.getByText(verdict)).toBeTruthy();
  expect(screen.getByText('Income')).toBeTruthy();
  expect(screen.getByText('Expenses')).toBeTruthy();
});

it('gives a month with no transactions zero totals and no verdict', () => {
  renderNet(summaryOf('0.00', '0.00', '0.00', 0));

  expect(screen.getAllByText('$0.00')).toHaveLength(3);
  expect(screen.queryByText('Balanced')).toBeNull();
});

it('keeps the sign of a hidden net and masks both totals', () => {
  renderNet(summaryOf('0.00', '2140.00', '-2140.00', 4), true);

  expect(screen.getByText('-$••••')).toBeTruthy();
  expect(screen.getAllByText('$••••')).toHaveLength(2);
  expect(screen.queryByText(/2[ ,]?140/)).toBeNull();
});
