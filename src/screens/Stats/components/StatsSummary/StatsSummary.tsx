import type { StatisticsSummary } from '@api/dto';
import { SummaryCard, toSummaryContent } from '@components';
import type { StatsBlock } from '@hooks/useStatsData';
import { formatMoney } from '@screens/Stats/format';

interface Props {
  block: StatsBlock<StatisticsSummary>;
  // "September", "28 Sep – 4 Oct": the selected period, so the card is named before its figures arrive.
  periodLabel: string;
  isCustom: boolean;
}

// The period's net in Home's summary card, with no verdict line: a report states figures, not savings.
const StatsSummary = ({ block, periodLabel, isCustom }: Props) => {
  const summary = block.data;
  const label = `${periodLabel} net`;
  const content =
    summary &&
    toSummaryContent(summary, {
      label,
      money: (amount) => formatMoney(amount, summary.currency),
      showComparison: !isCustom,
      noComparison: isCustom ? 'No comparison for custom periods' : 'No comparison for this period',
    });

  return (
    <SummaryCard
      label={label}
      content={content ?? null}
      isLoading={!block.hasError}
      loadingLabel="Loading the totals"
      error={block.hasError ? { text: 'Couldn’t load the totals', onRetry: block.retry } : null}
    />
  );
};

export default StatsSummary;
