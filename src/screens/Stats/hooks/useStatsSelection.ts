import { useRef, useState } from 'react';

import type { BreakdownMode } from '@screens/Stats/statsItems';
import { TransactionType } from '@shared/enums';

interface Selection {
  scope: string;
  trendKey: string | null;
  segmentKey: string | null;
  // Other's state and the full list's, per breakdown type and grouping.
  expanded: Partial<Record<View, boolean>>;
  full: Partial<Record<View, boolean>>;
}

type View = `${TransactionType}:${BreakdownMode}`;

const initial = (scope: string): Selection => ({ scope, trendKey: null, segmentKey: null, expanded: {}, full: {} });

// What the user picked on the charts and opened in the list. It belongs to one space and period:
// a new scope starts clean, while leaving the screen and coming back keeps it. The breakdown's type
// and grouping outlive a scope; changing either drops the segment, so a pick never carries over to a
// same-keyed group of the other breakdown, while each of the four views keeps its own Other and full list.
const useStatsSelection = (scope: string) => {
  const [breakdownType, setBreakdownType] = useState(TransactionType.EXPENSE);
  const [mode, setMode] = useState<BreakdownMode>('category');
  const [stored, setStored] = useState<Selection>(() => initial(scope));
  // Stored in this render, so a return to the previous scope does not bring its picks back.
  let current = stored;
  if (stored.scope !== scope) {
    current = initial(scope);
    setStored(current);
  }
  const view: View = `${breakdownType}:${mode}`;

  const update = (change: (selection: Selection) => Partial<Selection>) =>
    setStored((prev) => {
      const base = prev.scope === scope ? prev : initial(scope);

      return { ...base, ...change(base) };
    });

  // The trend flags its own touches before the screen sees them; any other touch drops its pick. The donut's pick
  // stays until it is cleared, tapped again or hidden by Show fewer, so the list can be scrolled and opened under it.
  const touchedTrendRef = useRef(false);

  const handleScreenTouch = () => {
    const isTrendTouch = touchedTrendRef.current;
    touchedTrendRef.current = false;

    if (!isTrendTouch && current.trendKey !== null) update(() => ({ trendKey: null }));
  };

  return {
    breakdownType,
    mode,
    selectedTrendKey: current.trendKey,
    selectedSegmentKey: current.segmentKey,
    isOtherExpanded: !!current.expanded[view],
    isFullList: !!current.full[view],
    changeBreakdownType: (type: TransactionType) => {
      if (type === breakdownType) return;
      setBreakdownType(type);
      update(() => ({ segmentKey: null }));
    },
    changeMode: (next: BreakdownMode) => {
      if (next === mode) return;
      setMode(next);
      update(() => ({ segmentKey: null }));
    },
    // Home asks for a type and a grouping together.
    focus: (type: TransactionType, next: BreakdownMode) => {
      setBreakdownType(type);
      setMode(next);
      update(() => ({ segmentKey: null }));
    },
    selectTrend: (key: string | null) => update(() => ({ trendKey: key })),
    // A pick whose row the preview hides opens the full list, so the row it highlights is there to see.
    selectSegment: (key: string | null, isHidden = false) =>
      update((selection) => ({
        segmentKey: key,
        ...(key !== null && isHidden && { full: { ...selection.full, [view]: true } }),
      })),
    toggleOther: () =>
      update((selection) => ({ expanded: { ...selection.expanded, [view]: !selection.expanded[view] } })),
    showFullList: () => update((selection) => ({ full: { ...selection.full, [view]: true } })),
    // Back to the preview: Other folds and a pick whose row goes out of sight is dropped.
    showPreview: (hiddenKeys: string[]) =>
      update((selection) => ({
        full: { ...selection.full, [view]: false },
        expanded: { ...selection.expanded, [view]: false },
        segmentKey:
          selection.segmentKey !== null && hiddenKeys.includes(selection.segmentKey) ? null : selection.segmentKey,
      })),
    markTrendTouch: () => {
      touchedTrendRef.current = true;
    },
    handleScreenTouch,
  };
};

export default useStatsSelection;
