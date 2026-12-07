import { fireEvent, render, screen } from '@testing-library/react-native';

import Fab from './Fab';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const renderFab = () => {
  const onExpense = jest.fn();
  const onIncome = jest.fn();
  render(<Fab onExpense={onExpense} onIncome={onIncome} />);

  return { onExpense, onIncome, fab: screen.getByRole('button', { name: 'Add expense' }) };
};

describe('Fab', () => {
  it('opens a new expense on a tap', () => {
    const { onExpense, onIncome, fab } = renderFab();

    fireEvent.press(fab);

    expect(onExpense).toHaveBeenCalledTimes(1);
    expect(onIncome).not.toHaveBeenCalled();
  });

  it('offers Income and Expense on a long-press', () => {
    const { onExpense, onIncome, fab } = renderFab();

    fireEvent(fab, 'longPress');
    fireEvent.press(screen.getByText('Income'));
    expect(onIncome).toHaveBeenCalledTimes(1);

    fireEvent(fab, 'longPress');
    fireEvent.press(screen.getByText('Expense'));
    expect(onExpense).toHaveBeenCalledTimes(1);
  });

  it('closes the open menu on a tap instead of adding anything', () => {
    const { onExpense, onIncome, fab } = renderFab();

    fireEvent(fab, 'longPress');
    fireEvent.press(fab);
    fireEvent.press(screen.getByText('Income'));

    expect(onExpense).not.toHaveBeenCalled();
    expect(onIncome).not.toHaveBeenCalled();

    fireEvent.press(fab);
    expect(onExpense).toHaveBeenCalledTimes(1);
  });

  it('adds income through its accessibility action', () => {
    const { onExpense, onIncome, fab } = renderFab();

    expect(fab.props.accessibilityActions).toEqual([{ name: 'addIncome', label: 'Add income' }]);
    fireEvent(fab, 'accessibilityAction', { nativeEvent: { actionName: 'addIncome' } });

    expect(onIncome).toHaveBeenCalledTimes(1);
    expect(onExpense).not.toHaveBeenCalled();
  });
});
