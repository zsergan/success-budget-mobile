import { GlassHeaderTitle, PeriodBar } from '@components';
import { useAppSelector } from '@redux/hooks';
import { selectCurrentSpace } from '@redux/state/space/selectors';
import type { Period, PeriodUnit } from '@shared/utils';

interface Props {
  period: Period;
  onPresetPress: (unit: PeriodUnit) => void;
  onOpenPicker: () => void;
  onReset: () => void;
}

// The rows of Stats' glass header: which space and currency the report is in, and its period.
const StatsHeader = ({ period, onPresetPress, onOpenPicker, onReset }: Props) => {
  const space = useAppSelector(selectCurrentSpace);

  return (
    <>
      <GlassHeaderTitle title="Stats" context={space ? `${space.name} · ${space.currency.code}` : undefined} />

      <PeriodBar period={period} onPresetPress={onPresetPress} onOpenPicker={onOpenPicker} onReset={onReset} />
    </>
  );
};

export default StatsHeader;
