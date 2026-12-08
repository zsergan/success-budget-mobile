import type { StatisticsSummary } from '@api/dto';
import { SummaryCard, toSummaryContent } from '@components';
import { useThemedStyles } from '@hooks';
import { homeMoney, homeResultLine } from '@screens/Home/homeFigures';

import createStyles from './style';

interface Props {
  // "October".
  monthName: string;
  summary: StatisticsSummary | undefined;
  isLoading: boolean;
  hasError: boolean;
  currencyCode?: string;
  isHidden: boolean;
  onRetry: () => void;
}

// The month's income minus its expenses, from the server's totals of the whole month, each total against the month
// before. A month with no transactions has no verdict: its zero is not a balance.
const MonthNet = ({ monthName, summary, isLoading, hasError, currencyCode, isHidden, onRetry }: Props) => {
  const styles = useThemedStyles(createStyles);
  const label = `${monthName} net`;
  const content =
    summary &&
    toSummaryContent(summary, { label, money: (amount) => homeMoney(amount, currencyCode, isHidden), isHidden });

  return (
    <SummaryCard
      label={label}
      content={content ?? null}
      result={summary && homeResultLine(summary, currencyCode, isHidden)}
      isLoading={isLoading}
      loadingLabel="Loading the month"
      error={hasError ? { text: 'Couldn’t load this month’s totals.', onRetry } : null}
      style={styles.card}
    />
  );
};

export default MonthNet;
