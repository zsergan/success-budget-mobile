import SegmentedControl from '@components/SegmentedControl/SegmentedControl';
import type { ThemePreference } from '@hooks';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

interface Props {
  preference: ThemePreference;
  onChange: (next: ThemePreference) => void;
}

const ThemeRow = ({ preference, onChange }: Props) => (
  <SegmentedControl options={OPTIONS} value={preference} onChange={onChange} accessibilityLabel="Theme" />
);

export default ThemeRow;
