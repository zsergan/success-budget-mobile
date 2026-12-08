import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_GAP, ROWS_TOP } from './style';

// The measured rows of a GlassHeader, starting from an estimate of their height so the first frame is close.
// `contentTop` is where the screen's scrolling content starts; scroll indicators clear `rowsHeight`.
const useGlassHeader = (estimatedRows: number) => {
  const { top } = useSafeAreaInsets();
  const [rowsHeight, setRowsHeight] = useState(top + ROWS_TOP + estimatedRows);

  return { rowsHeight, onRowsHeight: setRowsHeight, contentTop: rowsHeight + CONTENT_GAP };
};

export default useGlassHeader;
