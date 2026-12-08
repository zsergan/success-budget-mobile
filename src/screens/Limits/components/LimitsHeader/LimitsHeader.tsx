import { GlassHeaderTitle } from '@components';
import { formatMonthYear, getDaysLeftInMonth } from '@shared/utils';

// Limits count the device's current month only, so the header names it and has no period controls.
const LimitsHeader = () => {
  const today = new Date();

  return (
    <GlassHeaderTitle title="Limits" context={`${formatMonthYear(today)} · ${getDaysLeftInMonth(today)} days left`} />
  );
};

export default LimitsHeader;
