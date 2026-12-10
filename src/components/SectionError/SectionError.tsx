import Banner from '@components/Banner/Banner';

interface Props {
  text: string;
  onRetry: () => void;
  isRetrying?: boolean;
  // Names what Retry loads for a screen reader, e.g. "Retry loading members".
  retryAccessibilityLabel?: string;
}

// A part of the screen that failed to load while the rest stays usable; it has its own Retry because no primary
// action nearby would load it.
const SectionError = ({ text, onRetry, isRetrying = false, retryAccessibilityLabel }: Props) => (
  <Banner
    tone="danger"
    text={text}
    actionLabel="Retry"
    actionAccessibilityLabel={retryAccessibilityLabel}
    isBusy={isRetrying}
    onAction={onRetry}
  />
);

export default SectionError;
