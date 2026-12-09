import type { StatisticsSummary } from '@api/dto';
import { STATS_FIXTURES } from '@screens/Stats/fixtures/statsFixtures';
import { formatMoneyAmount, withCurrencySymbol } from '@shared/utils';

import { toSummaryContent } from './summaryContent';

const base = STATS_FIXTURES.month.summary;

const summaryOf = (
  income: string,
  expense: string,
  net: string,
  change: StatisticsSummary['change'] = null,
  count = 9,
): StatisticsSummary => ({
  ...base,
  period: { ...base.period, type: 'month', start_date: '2026-09-01', end_date: '2026-09-30' },
  income: { amount: income, count: 1 },
  expense: { amount: expense, count: 8 },
  net,
  transactions_count: count,
  previous: change && {
    start_date: '2026-08-01',
    end_date: '2026-08-31',
    actual_end_date: '2026-08-28',
    income: { amount: '0.00', count: 0 },
    expense: { amount: '0.00', count: 0 },
    net: '0.00',
    transactions_count: 0,
  },
  change,
});

const money = (amount: string) => formatMoneyAmount(amount, 'USD');
const hidden = () => withCurrencySymbol('••••', 'USD');
const options = { label: 'September net', money };

describe('toSummaryContent', () => {
  it('leads with the net, unsigned when positive, with a real minus when negative and none at zero', () => {
    expect(toSummaryContent(summaryOf('4200.00', '3150.00', '1050.00'), options)).toMatchObject({
      net: '$1 050.00',
      netTone: 'positive',
      netLabel: 'September net, $1 050.00, income minus expenses',
    });
    expect(toSummaryContent(summaryOf('3100.00', '3540.00', '-440.00'), options)).toMatchObject({
      net: '−$440.00',
      netTone: 'negative',
    });
    expect(toSummaryContent(summaryOf('1200.00', '1200.00', '-0.00'), options)).toMatchObject({
      net: '$0.00',
      netTone: 'zero',
    });
    expect(toSummaryContent(summaryOf('0.00', '0.00', '0.00', null, 0), options).netTone).toBe('empty');
  });

  it('gives each total one arrow, its money and share, and names the compared dates once', () => {
    const content = toSummaryContent(
      summaryOf('3700.00', '2860.40', '839.60', {
        income: { delta: '434.00', percent: 12.0 },
        expense: { delta: '-24.80', percent: -0.86 },
        net: { delta: '458.80', percent: 120 },
      }),
      options,
    );

    expect(content.panels[0]).toEqual({
      label: 'Income',
      amount: '$3 700.00',
      amountLabel: 'Income, $3 700.00',
      change: {
        direction: 'up',
        text: '$434.00 (12%)',
        tone: 'good',
        accessibilityLabel: 'Income increased by $434.00, 12 percent, compared with 1–28 Aug',
      },
    });
    expect(content.panels[1].change).toEqual({
      direction: 'down',
      text: '$24.80 (<1%)',
      tone: 'good',
      accessibilityLabel: 'Expenses decreased by $24.80, less than 1 percent, compared with 1–28 Aug',
    });
    expect(content.footnote).toBe('Compared with 1–28 Aug');
  });

  it('says No change for equal totals and gives a zero base its money alone', () => {
    const content = toSummaryContent(
      summaryOf('1700.00', '200.00', '1500.00', {
        income: { delta: '1700.00', percent: null },
        expense: { delta: '0.00', percent: 0 },
        net: { delta: '1700.00', percent: null },
      }),
      options,
    );

    expect(content.panels[0].change).toMatchObject({ direction: 'up', text: '$1 700.00' });
    expect(content.panels[1].change).toEqual({
      direction: null,
      text: 'No change',
      tone: 'neutral',
      accessibilityLabel: 'Expenses unchanged compared with 1–28 Aug',
    });
  });

  it('hides every amount, the deltas and what is spoken too, but keeps the shares and the minus', () => {
    const content = toSummaryContent(
      summaryOf('3100.00', '3540.00', '-440.00', {
        income: { delta: '-20.00', percent: -0.6 },
        expense: { delta: '460.00', percent: 14.9 },
        net: { delta: '-480.00', percent: null },
      }),
      { ...options, money: hidden, isHidden: true },
    );
    const everything = JSON.stringify(content);

    expect(content.net).toBe('−$••••');
    expect(content.netLabel).toBe('September net, minus a hidden amount, income minus expenses');
    expect(content.panels[1]).toMatchObject({
      amount: '$••••',
      amountLabel: 'Expenses, a hidden amount',
      change: {
        text: '$•••• (15%)',
        accessibilityLabel: 'Expenses increased by a hidden amount, 15 percent, compared with 1–28 Aug',
      },
    });
    expect(everything).not.toMatch(/\d{2,}\.\d\d|440|460|3[\s ]?100/);
  });

  it('draws no comparison where there is none, with the caller’s reason', () => {
    const custom = toSummaryContent(
      summaryOf('10.00', '5.00', '5.00', {
        income: { delta: '1.00', percent: 1 },
        expense: { delta: '1.00', percent: 1 },
        net: { delta: '0.00', percent: 0 },
      }),
      { ...options, showComparison: false, noComparison: 'No comparison for custom periods' },
    );

    expect(custom.panels.map((panel) => panel.change)).toEqual([null, null]);
    expect(custom.footnote).toBe('No comparison for custom periods');
    expect(toSummaryContent(summaryOf('10.00', '5.00', '5.00'), options).footnote).toBeNull();
  });

  it('keeps every cent of totals past the precision of a number', () => {
    const content = toSummaryContent(
      summaryOf('98765432109876543.21', '0.00', '98765432109876543.21', {
        income: { delta: '98765432109876543.21', percent: null },
        expense: { delta: '0.00', percent: null },
        net: { delta: '98765432109876543.21', percent: null },
      }),
      options,
    );

    expect(content.net).toBe('$98 765 432 109 876 543.21');
    expect(content.panels[0].change?.text).toBe('$98 765 432 109 876 543.21');
  });
});
