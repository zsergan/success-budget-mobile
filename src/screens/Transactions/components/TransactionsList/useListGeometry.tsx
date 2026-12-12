import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

interface Frame {
  y: number;
  height: number;
}

type ReportFrame = (id: string, frame: Frame | null) => void;

// Given to the list's cells from around its scroll view, the one place the list lets wrap them.
const FramesContext = createContext<ReportFrame | null>(null);

export const FramesProvider = FramesContext.Provider;

// A row reaches the screen once this share of it shows below the header.
export const VISIBLE_PERCENT = 60;

interface CellProps {
  cellKey: string;
  index: number;
  item: unknown;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
}

const rowIdOf = (item: unknown) =>
  typeof item === 'object' && item !== null && 'id' in item && typeof item.id === 'string' ? item.id : null;

// A list cell that reports where its row sits in the content; day headers and footers report nothing.
export const MeasuredCell = ({ cellKey: _cellKey, index: _index, item, onLayout, ...rest }: CellProps) => {
  const report = useContext(FramesContext);
  const id = rowIdOf(item);

  // An unmounted row's frame goes stale as the content above it changes, so only mounted rows have one.
  useEffect(
    () => () => {
      if (id) report?.(id, null);
    },
    [id, report],
  );

  return (
    <View
      {...rest}
      onLayout={(event) => {
        onLayout?.(event);
        const { y, height } = event.nativeEvent.layout;
        if (id) report?.(id, { y, height });
      }}
    />
  );
};

interface Metrics {
  scrollY: number;
  viewport: number;
  contentHeight: number;
  contentTop: number;
}

// A row not measured yet is taken as shown, as the list reported it.
const isShown = (frame: Frame | undefined, { scrollY, viewport, contentTop }: Metrics) => {
  if (!frame?.height) return true;

  const rowTop = frame.y - scrollY;
  const shown = Math.min(rowTop + frame.height, viewport || Infinity) - Math.max(rowTop, contentTop);
  return (100 * shown) / frame.height >= VISIBLE_PERCENT;
};

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index]);

// Which rows show between the glass header and the list's bottom edge, and where to scroll to put one there. Rows the
// list reports as viewable over its whole height are narrowed down to those the header leaves in sight.
const useListGeometry = (
  contentTop: number,
  onVisibleChange: (ids: string[]) => void,
  // Called whenever a row reports where it now sits.
  onRowMeasured?: (id: string) => void,
) => {
  const framesRef = useRef(new Map<string, Frame>());
  // Frames measured before what lies above their rows changed: a row may have moved since, until it reports again.
  const staleRef = useRef(new Set<string>());
  const metricsRef = useRef<Metrics>({ scrollY: 0, viewport: 0, contentHeight: 0, contentTop });
  const viewableIdsRef = useRef<string[]>([]);
  const visibleIdsRef = useRef<string[]>([]);
  const onVisibleChangeRef = useRef(onVisibleChange);
  const onRowMeasuredRef = useRef(onRowMeasured);

  useEffect(() => {
    onVisibleChangeRef.current = onVisibleChange;
    onRowMeasuredRef.current = onRowMeasured;
  }, [onVisibleChange, onRowMeasured]);

  // The list keeps its first handlers, so all of these stay the same and read refs.
  const geometry = useMemo(() => {
    // `force` passes the rows on even when unchanged, as the list's own viewability callback always did.
    const update = (force = false) => {
      const ids = viewableIdsRef.current.filter((id) => isShown(framesRef.current.get(id), metricsRef.current));
      if (!force && sameIds(ids, visibleIdsRef.current)) return;

      visibleIdsRef.current = ids;
      onVisibleChangeRef.current(ids);
    };

    const reportFrame: ReportFrame = (id, frame) => {
      staleRef.current.delete(id);
      if (frame) framesRef.current.set(id, frame);
      else framesRef.current.delete(id);
      update();
      if (frame) onRowMeasuredRef.current?.(id);
    };

    return {
      update,
      invalidate: (ids: string[]) => ids.forEach((id) => framesRef.current.has(id) && staleRef.current.add(id)),
      setViewable: (ids: string[]) => {
        viewableIdsRef.current = ids;
        update(true);
      },
      // Where to scroll so the row sits at `viewPosition` of the space under the header (0 its top, 1 its bottom); a
      // row taller than that space starts right under the header; `isAtEnd` when the list ends too soon to get it there.
      // Null while the row is not measured since what lies above it changed.
      offsetFor: (id: string, viewPosition: number) => {
        const frame = framesRef.current.get(id);
        const { viewport, contentHeight, contentTop: top } = metricsRef.current;
        if (!frame || staleRef.current.has(id) || !viewport) return null;

        const space = viewport - top;
        const rowTop = frame.height > space ? top : top + viewPosition * (space - frame.height);
        const end = contentHeight ? Math.max(0, contentHeight - viewport) : Infinity;
        const wanted = Math.max(0, frame.y - rowTop);
        return { y: Math.min(wanted, end), isAtEnd: wanted > end };
      },
      onLayout: (event: LayoutChangeEvent) => {
        metricsRef.current.viewport = event.nativeEvent.layout.height;
        update();
      },
      onContentSizeChange: (_width: number, height: number) => {
        metricsRef.current.contentHeight = height;
      },
      onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        metricsRef.current.scrollY = event.nativeEvent.contentOffset.y;
        update();
      },
      reportFrame,
    };
  }, []);

  useEffect(() => {
    metricsRef.current.contentTop = contentTop;
    geometry.update();
  }, [contentTop, geometry]);

  return { ...geometry, visibleIdsRef };
};

export default useListGeometry;
