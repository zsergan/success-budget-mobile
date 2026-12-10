import { useState } from 'react';

interface Props {
  // What is shown could not be brought up to date; false while nothing failed or the screen shows a failure of its own.
  failed: boolean;
  isUpdating: boolean;
  retry: () => void;
}

// A failed refresh keeps the earlier data under one lasting banner, with no toast for the same failure: it stays
// through Retry, comes back to Retry when the attempt fails again and goes once the data is current.
const useRefreshFailure = ({ failed, isUpdating, retry }: Props) => {
  const [isRetrying, setRetrying] = useState(false);

  if (isRetrying && !isUpdating) setRetrying(false);

  return {
    isShown: failed || isRetrying,
    isRetrying,
    retry: () => {
      setRetrying(true);
      retry();
    },
  };
};

export default useRefreshFailure;
