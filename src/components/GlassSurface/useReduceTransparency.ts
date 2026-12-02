import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// The system's Reduce Transparency, followed while the app runs; Android has no such setting and always reports false.
const useReduceTransparency = () => {
  const [isReduced, setIsReduced] = useState(false);

  useEffect(() => {
    // A change reported before the first query answers is newer than that answer.
    let isQueryCurrent = true;
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', (value) => {
      isQueryCurrent = false;
      setIsReduced(value);
    });
    AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
      if (isQueryCurrent) setIsReduced(value);
    });

    return () => {
      isQueryCurrent = false;
      subscription.remove();
    };
  }, []);

  return isReduced;
};

export default useReduceTransparency;
