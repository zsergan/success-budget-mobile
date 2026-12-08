import type { Money, StatisticsChange, StatisticsSummary } from '@api/dto';
import type { ChangeTone } from '@shared/utils';
import { describeChange, formatComparedPeriod, keepTogether, MINUS } from '@shared/utils';

export type NetTone = 'positive' | 'negative' | 'zero' | 'empty';

export interface SummaryChange {
  direction: 'up' | 'down' | null;
  // "$110.40 (4%)", "$1,700.00" for a zero base, or "No change".
  text: string;
  tone: ChangeTone;
  accessibilityLabel: string;
}

export interface SummaryPanel {
  label: string;
  amount: string;
  amountLabel: string;
  change: SummaryChange | null;
}

export interface SummaryContent {
  net: string;
  netTone: NetTone;
  netLabel: string;
  panels: [SummaryPanel, SummaryPanel];
  // The compared dates, once under both panels, or why there is nothing to compare.
  footnote: string | null;
}

interface Options {
  // "September net", also the start of what a screen reader says for the net.
  label: string;
  // An unsigned money string as the screen shows it; a hidden amount is masked here.
  money: (amount: Money) => string;
  isHidden?: boolean;
  showComparison?: boolean;
  // The footnote when there is no comparison.
  noComparison?: string | null;
}

const unsigned = (amount: Money) => amount.trim().replace(/^[-+]/, '');
const isZero = (amount: Money) => !/[1-9]/.test(amount);

const spokenPercent = (percent: string) => percent.replace('<1%', 'less than 1 percent').replace('%', ' percent');

const toChange = (
  change: StatisticsChange,
  kind: 'income' | 'expense',
  label: string,
  range: string,
  { money, isHidden }: Pick<Options, 'money' | 'isHidden'>,
): SummaryChange => {
  const { direction, amount, percent, tone } = describeChange(change, kind);
  if (direction === null) {
    return { direction, text: 'No change', tone, accessibilityLabel: `${label} unchanged compared with ${range}` };
  }

  const shown = keepTogether(money(amount));
  const spoken = isHidden ? 'a hidden amount' : shown;

  return {
    direction,
    text: percent ? `${shown} (${percent})` : shown,
    tone,
    accessibilityLabel: `${label} ${direction === 'up' ? 'increased' : 'decreased'} by ${spoken}${
      percent ? `, ${spokenPercent(percent)}` : ''
    }, compared with ${range}`,
  };
};

// The period's income minus its expenses, each total against the API's previous period. Money stays the exact strings
// the server sent; `money` only draws them, so a caller that hides amounts hides every one of them, deltas included.
export const toSummaryContent = (
  summary: StatisticsSummary,
  { label, money, isHidden = false, showComparison = true, noComparison = null }: Options,
): SummaryContent => {
  const net = summary.net.trim();
  const isNegative = net.startsWith('-') && !isZero(net);
  const netText = `${isNegative ? MINUS : ''}${keepTogether(money(unsigned(net)))}`;
  const netTone: NetTone =
    summary.transactions_count === 0 ? 'empty' : isZero(net) ? 'zero' : isNegative ? 'negative' : 'positive';
  const range = showComparison && summary.previous ? formatComparedPeriod(summary.period, summary.previous) : null;

  const panel = (kind: 'income' | 'expense', panelLabel: string): SummaryPanel => {
    const amount = keepTogether(money(summary[kind].amount));

    return {
      label: panelLabel,
      amount,
      amountLabel: `${panelLabel}, ${isHidden ? 'a hidden amount' : amount}`,
      change:
        range && summary.change ? toChange(summary.change[kind], kind, panelLabel, range, { money, isHidden }) : null,
    };
  };

  return {
    net: netText,
    netTone,
    netLabel: `${label}, ${isHidden ? `${isNegative ? 'minus ' : ''}a hidden amount` : netText}, income minus expenses`,
    panels: [panel('income', 'Income'), panel('expense', 'Expenses')],
    footnote: range && summary.change ? `Compared with ${range}` : noComparison,
  };
};
