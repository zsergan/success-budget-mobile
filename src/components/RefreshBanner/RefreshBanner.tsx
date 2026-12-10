import Banner from '@components/Banner/Banner';

export const REFRESH_FAILED_TEXT = 'Couldn’t update. You’re seeing the last loaded data.';

interface Props {
  isRetrying?: boolean;
  onRetry: () => void;
}

// The one banner for a refresh that failed while the last loaded data stays on screen (see useRefreshFailure).
const RefreshBanner = ({ isRetrying = false, onRetry }: Props) => (
  <Banner
    tone="neutral"
    icon="refresh"
    text={REFRESH_FAILED_TEXT}
    actionLabel="Retry"
    isBusy={isRetrying}
    onAction={onRetry}
  />
);

export default RefreshBanner;
