import { useState } from 'react';

interface Props {
  // The failed attempt, or null while nothing failed or the screen shows a failure of its own.
  attempt: string | null;
  isUpdating: boolean;
  retryFailed: () => void;
}

// A failed refresh keeps the earlier figures under one lasting banner, with no toast for the same failure: it stays
// through Retry, comes back to Retry when the attempt fails again and goes once the figures are current or another
// space or period is picked.
const useUpdateFailure = ({ attempt, isUpdating, retryFailed }: Props) => {
  const [isRetrying, setRetrying] = useState(false);

  if (isRetrying && !isUpdating) setRetrying(false);

  const retry = () => {
    setRetrying(true);
    retryFailed();
  };

  return { isShown: attempt !== null || isRetrying, isRetrying, retry };
};

export default useUpdateFailure;
