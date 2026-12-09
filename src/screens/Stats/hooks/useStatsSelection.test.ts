import { act, renderHook } from '@testing-library/react-native';

import { TransactionType } from '@shared/enums';
import useStatsSelection from './useStatsSelection';

const setup = (scope = 'september') =>
  renderHook(({ scope: s }: { scope: string }) => useStatsSelection(s), { initialProps: { scope } });

describe('useStatsSelection', () => {
  it('starts on expenses by category', () => {
    const { result } = setup();

    expect(result.current).toMatchObject({ breakdownType: TransactionType.EXPENSE, mode: 'category' });
  });

  it('changes the type and the grouping independently', () => {
    const { result } = setup();

    act(() => result.current.changeMode('assignment'));
    act(() => result.current.changeBreakdownType(TransactionType.INCOME));
    expect(result.current).toMatchObject({ breakdownType: TransactionType.INCOME, mode: 'assignment' });

    act(() => result.current.changeMode('category'));
    expect(result.current).toMatchObject({ breakdownType: TransactionType.INCOME, mode: 'category' });
  });

  it('keeps Other open per type and grouping', () => {
    const { result } = setup();

    act(() => result.current.toggleOther());
    expect(result.current.isOtherExpanded).toBe(true);

    act(() => result.current.changeMode('assignment'));
    expect(result.current.isOtherExpanded).toBe(false);

    act(() => result.current.changeBreakdownType(TransactionType.INCOME));
    act(() => result.current.changeMode('category'));
    expect(result.current.isOtherExpanded).toBe(false);

    act(() => result.current.changeBreakdownType(TransactionType.EXPENSE));
    expect(result.current.isOtherExpanded).toBe(true);
  });

  it('drops the segment on a change of type or grouping, and does not bring it back', () => {
    const { result } = setup();

    act(() => result.current.selectSegment('member:1'));
    act(() => result.current.changeBreakdownType(TransactionType.INCOME));
    expect(result.current.selectedSegmentKey).toBeNull();

    act(() => result.current.changeBreakdownType(TransactionType.EXPENSE));
    expect(result.current.selectedSegmentKey).toBeNull();

    act(() => result.current.selectSegment('category:12'));
    act(() => result.current.changeMode('assignment'));
    act(() => result.current.changeMode('category'));
    expect(result.current.selectedSegmentKey).toBeNull();
  });

  it('keeps the segment when the active type or grouping is pressed again', () => {
    const { result } = setup();

    act(() => result.current.selectSegment('category:12'));
    act(() => {
      result.current.changeBreakdownType(TransactionType.EXPENSE);
      result.current.changeMode('category');
    });

    expect(result.current.selectedSegmentKey).toBe('category:12');
  });

  it('starts clean in a new space or period, keeping the type and grouping', () => {
    const { result, rerender } = setup();

    act(() => {
      result.current.changeBreakdownType(TransactionType.INCOME);
      result.current.changeMode('assignment');
    });
    act(() => {
      result.current.toggleOther();
      result.current.selectSegment('member:1');
      result.current.selectTrend('2026-W39');
    });
    rerender({ scope: 'october' });

    expect(result.current).toMatchObject({
      breakdownType: TransactionType.INCOME,
      mode: 'assignment',
      isOtherExpanded: false,
      selectedSegmentKey: null,
      selectedTrendKey: null,
    });
  });

  it.each([
    ['period', 'september', 'october'],
    ['space', '[1,"september"]', '[2,"september"]'],
  ])('does not bring the old picks back on a return to the previous %s', (_name, first, second) => {
    const { result, rerender } = setup(first);

    act(() => {
      result.current.toggleOther();
      result.current.selectSegment('category:12');
      result.current.selectTrend('2026-W39');
    });
    rerender({ scope: second });
    rerender({ scope: first });

    expect(result.current).toMatchObject({
      isOtherExpanded: false,
      selectedSegmentKey: null,
      selectedTrendKey: null,
    });
  });

  it("drops the trend's pick on a touch outside it, while the donut's pick stays until it is cleared", () => {
    const { result } = setup();

    act(() => {
      result.current.selectSegment('category:12');
      result.current.selectTrend('2026-W39');
    });

    act(() => {
      result.current.markTrendTouch();
      result.current.handleScreenTouch();
    });
    expect(result.current.selectedTrendKey).toBe('2026-W39');

    act(() => result.current.handleScreenTouch());
    expect(result.current.selectedTrendKey).toBeNull();
    expect(result.current.selectedSegmentKey).toBe('category:12');

    act(() => result.current.selectSegment(null));
    expect(result.current.selectedSegmentKey).toBeNull();
  });

  it('keeps the full list per type and grouping, and starts each new scope on the preview', () => {
    const { result, rerender } = setup();

    act(() => result.current.showFullList());
    expect(result.current.isFullList).toBe(true);

    act(() => result.current.changeBreakdownType(TransactionType.INCOME));
    expect(result.current.isFullList).toBe(false);

    act(() => result.current.changeBreakdownType(TransactionType.EXPENSE));
    expect(result.current.isFullList).toBe(true);

    rerender({ scope: 'october' });
    expect(result.current.isFullList).toBe(false);
  });

  it('opens the full list for a pick hidden by the preview, and leaves it open when the pick is cleared', () => {
    const { result } = setup();

    act(() => result.current.selectSegment('category:2'));
    expect(result.current.isFullList).toBe(false);

    act(() => result.current.selectSegment('other', true));
    expect(result.current).toMatchObject({ selectedSegmentKey: 'other', isFullList: true });

    act(() => result.current.selectSegment(null));
    expect(result.current).toMatchObject({ selectedSegmentKey: null, isFullList: true });
  });

  it('goes back to the preview with Other folded, dropping only a pick the preview hides', () => {
    const { result } = setup();

    act(() => {
      result.current.showFullList();
      result.current.toggleOther();
      result.current.selectSegment('category:2');
    });
    act(() => result.current.showPreview(['category:5', 'other']));
    expect(result.current).toMatchObject({
      isFullList: false,
      isOtherExpanded: false,
      selectedSegmentKey: 'category:2',
    });

    act(() => {
      result.current.showFullList();
      result.current.selectSegment('category:5');
    });
    act(() => result.current.showPreview(['category:5', 'other']));
    expect(result.current).toMatchObject({ isFullList: false, selectedSegmentKey: null });
  });
});
