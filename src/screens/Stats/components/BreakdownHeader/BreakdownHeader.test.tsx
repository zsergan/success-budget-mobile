import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { TransactionType } from '@shared/enums';
import { colorThemes } from '@shared/theme';

import BreakdownHeader from './BreakdownHeader';

const renderHeader = () => {
  const onTypeChange = jest.fn();
  const onModeChange = jest.fn();
  render(
    <BreakdownHeader
      type={TransactionType.EXPENSE}
      mode="category"
      onTypeChange={onTypeChange}
      onModeChange={onModeChange}
    />,
  );

  return { onTypeChange, onModeChange };
};

it('switches the type with a compact segmented control and the grouping with choice chips under it', () => {
  const { onTypeChange, onModeChange } = renderHeader();

  expect(StyleSheet.flatten(screen.getByRole('tab', { name: 'Expense' }).props.style).minHeight).toBe(26);
  expect(screen.getByRole('radio', { name: 'By category' }).props.accessibilityState).toMatchObject({
    selected: true,
  });

  fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
  fireEvent.press(screen.getByRole('radio', { name: 'By assignment' }));

  expect(onTypeChange).toHaveBeenCalledWith(TransactionType.INCOME);
  expect(onModeChange).toHaveBeenCalledWith('assignment');
});

it('leaves an already chosen type or grouping alone', () => {
  const { onTypeChange, onModeChange } = renderHeader();

  fireEvent.press(screen.getByRole('tab', { name: 'Expense' }));
  fireEvent.press(screen.getByRole('radio', { name: 'By category' }));

  expect(onTypeChange).not.toHaveBeenCalled();
  expect(onModeChange).not.toHaveBeenCalled();
});

it('keeps the selected labels neutral: text on the thumb, page background on the chip', () => {
  const { colors } = colorThemes.light;
  renderHeader();

  expect(StyleSheet.flatten(screen.getByText('Expense').props.style).color).toBe(colors.text);
  expect(StyleSheet.flatten(screen.getByText('By category').props.style).color).toBe(colors.bg);
});
