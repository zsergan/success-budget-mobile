import { useLayoutEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';

import type { ExplainsRead } from '@redux/api/explainedReads';
import { explainReads } from '@redux/api/explainedReads';

interface Props {
  // What is shown could not be brought up to date; false while nothing failed or the screen shows a failure of its own.
  failed: boolean;
  isUpdating: boolean;
  retry: () => void;
  // The reads whose failure would set `failed`; while the screen is in view, their 429 brings no toast.
  explains: ExplainsRead;
}

// A failed refresh keeps the earlier data under one lasting banner, with no toast for the same failure: it stays
// through Retry, comes back to Retry when the attempt fails again and goes once the data is current.
const useRefreshFailure = ({ failed, isUpdating, retry, explains }: Props) => {
  const [isRetrying, setRetrying] = useState(false);
  const isFocused = useIsFocused();

  if (isRetrying && !isUpdating) setRetrying(false);

  // Only in view: a screen kept mounted behind another one leaves that one's reads their own feedback.
  useLayoutEffect(() => (isFocused ? explainReads(explains) : undefined), [isFocused, explains]);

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
