import { Provider } from 'react-redux';
import { StyleSheet } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { createAppStore } from '@redux/Store';
import { TransactionType } from '@shared/enums';
import HistoryFilters from './HistoryFilters';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-secure-store');

const TARGET = 44;

const renderFilters = () => {
  const handlers = {
    onOpenPeriod: jest.fn(),
    onOpenType: jest.fn(),
    onOpenAssignment: jest.fn(),
    onClearType: jest.fn(),
    onClearAssignment: jest.fn(),
  };
  render(
    <Provider store={createAppStore()}>
      <HistoryFilters
        periodLabel="December 2026"
        isPeriodSet={false}
        filters={{
          transactionType: TransactionType.EXPENSE,
          assignment: 'member:7',
          assignmentName: 'Alexandra Konstantinopolskaya-Rimsky',
        }}
        {...handlers}
      />
    </Provider>,
  );

  return handlers;
};

const touchableOf = (label: string) => screen.getByLabelText(label);
const isAction = (node: ReactTestInstance) =>
  typeof node.type === 'string' && node.props.accessibilityRole === 'button';

// Nothing between the action and its chip may cut its target: no box shorter than 44 pt and no clipping.
const ancestorsUpToChip = (node: ReactTestInstance) => {
  const chain: ReactTestInstance[] = [];
  for (let current = node.parent; current; current = current.parent) {
    chain.push(current);
    if (StyleSheet.flatten(current.props.style)?.flexDirection === 'row') break;
  }
  return chain;
};

describe('HistoryFilters', () => {
  it.each(['Remove the Expenses filter', 'Remove the Alexandra Konstantinopolskaya-Rimsky filter'])(
    'gives "%s" a full 44 pt target of its own beside the chip’s main action',
    (label) => {
      renderFilters();
      const clear = touchableOf(label);
      const style = StyleSheet.flatten(clear.props.style);

      expect(clear.props.hitSlop).toBeUndefined();
      expect(style.width).toBeGreaterThanOrEqual(TARGET);
      expect(style.minHeight).toBeGreaterThanOrEqual(TARGET);
      expect(style.flexShrink ?? 0).toBe(0);

      const chip = ancestorsUpToChip(clear).at(-1)!;
      const chipStyle = StyleSheet.flatten(chip.props.style);
      expect(chipStyle.minHeight).toBeGreaterThanOrEqual(TARGET);
      for (const node of ancestorsUpToChip(clear)) {
        const box = StyleSheet.flatten(node.props.style) ?? {};
        expect(box.overflow).not.toBe('hidden');
        expect(box.height ?? Infinity).toBeGreaterThanOrEqual(TARGET);
        expect(box.maxHeight ?? Infinity).toBeGreaterThanOrEqual(TARGET);
      }

      // The main action is a sibling that gives way to a long name, never a parent of the ✕.
      const main = chip.findAll((node) => isAction(node) && node !== clear);
      expect(main).toHaveLength(1);
      expect(StyleSheet.flatten(main[0].props.style).flexShrink).toBe(1);
      expect(StyleSheet.flatten(main[0].props.style).minHeight).toBeGreaterThanOrEqual(TARGET);
      expect(main[0].findAll((node) => node === clear)).toHaveLength(0);
    },
  );

  it('clears only its own filter, once, while the chip itself still opens its sheet', () => {
    const handlers = renderFilters();

    fireEvent.press(screen.getByLabelText('Remove the Expenses filter'));
    expect(handlers.onClearType).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenType).not.toHaveBeenCalled();
    expect(handlers.onClearAssignment).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText('Expenses. Change filter'));
    expect(handlers.onOpenType).toHaveBeenCalledTimes(1);
    expect(handlers.onClearType).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByLabelText('Remove the Alexandra Konstantinopolskaya-Rimsky filter'));
    expect(handlers.onClearAssignment).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenAssignment).not.toHaveBeenCalled();
  });

  it('draws the 32 pt fill behind the actions without taking their touches', () => {
    renderFilters();
    const clear = touchableOf('Remove the Expenses filter');
    const chip = ancestorsUpToChip(clear).at(-1)!;
    const fill = chip.findAll((node) => node.props.pointerEvents === 'none' && node.props.style)[0];
    const style = StyleSheet.flatten(fill.props.style);

    expect(style.position).toBe('absolute');
    expect(style.top).toBe((TARGET - 32) / 2);
    expect(style.bottom).toBe((TARGET - 32) / 2);
  });
});
