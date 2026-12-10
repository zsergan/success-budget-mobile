import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { FieldRevealProvider } from '@components/RootLayout/FieldReveal';

import AmountField from './AmountField';
import { amountFontSize, amountInputHeight } from './style';

type FieldProps = Partial<Parameters<typeof AmountField>[0]>;

const field = (props: FieldProps) => (
  <AmountField
    value=""
    onChange={jest.fn()}
    autoFocus={false}
    typeColor="#c00"
    isIncome={false}
    currencyCode="USD"
    {...props}
  />
);

const slotWidth = () =>
  StyleSheet.flatten(screen.getByTestId('amount-sign-slot', { includeHiddenElements: true }).props.style).width;
const sign = () => screen.getByText(/^[+−]$/, { includeHiddenElements: true });
const signOpacity = () => StyleSheet.flatten(sign().props.style).opacity;
const inputHeight = () => StyleSheet.flatten(screen.getByLabelText('Amount').props.style).height;

describe('AmountField', () => {
  it('keeps the sign slot one width from empty to the first character and back', () => {
    render(field({}));
    const width = slotWidth();
    expect(width).toBeGreaterThan(0);
    expect(signOpacity()).toBe(0);

    screen.rerender(field({ value: '5' }));
    expect(slotWidth()).toBe(width);
    expect(signOpacity()).toBe(1);

    screen.rerender(field({ value: '' }));
    expect(slotWidth()).toBe(width);
    expect(signOpacity()).toBe(0);
  });

  it('hides the sign for input that is only spaces', () => {
    render(field({ value: '  ' }));

    expect(signOpacity()).toBe(0);
  });

  it('switches the sign with the type without touching the value or the slot', () => {
    render(field({ value: '12.5' }));
    const width = slotWidth();
    expect(sign().children).toEqual(['−']);

    screen.rerender(field({ value: '12.5', isIncome: true }));

    expect(sign().children).toEqual(['+']);
    expect(slotWidth()).toBe(width);
    expect(screen.getByLabelText('Amount').props.value).toBe('12.5');
  });

  it.each(['1', '1234567', '1234567890'])('keeps the slot width at every font-size tier: %s', (value) => {
    render(field({}));
    const width = slotWidth();

    screen.rerender(field({ value }));

    expect(slotWidth()).toBe(width);
  });

  it('keeps the input one height from empty through every tier and back to empty', () => {
    render(field({}));
    const height = inputHeight();

    ['1', '1234567', '1234567890.5', ''].forEach((value) => {
      screen.rerender(field({ value }));
      expect(inputHeight()).toBe(height);
    });
    screen.rerender(field({ value: '', isIncome: true }));
    expect(inputHeight()).toBe(height);
  });

  it("fits the largest tier's whole line, caret included, and grows with the system text size", () => {
    const lineOf = (fontScale: number) => 1.26 * amountFontSize('1') * fontScale;

    [1, 1.35, 2.35].forEach((fontScale) => expect(amountInputHeight(fontScale)).toBeGreaterThan(lineOf(fontScale)));
    expect(amountInputHeight(2)).toBeGreaterThan(amountInputHeight(1));
  });

  it.each([
    ['1,234.50', '1234.50'],
    ['1.234,50', '1234.50'],
    ['1.234.567', '1234567'],
    ['1 234,50', '1234.50'],
    ['1234.50', '1234.50'],
    ['12,5', '12.5'],
    ['.', '0.'],
    ['', ''],
  ])('passes a pasted or typed %j on as %j', (text, expected) => {
    const onChange = jest.fn();
    render(field({ value: '7', onChange }));

    fireEvent.changeText(screen.getByLabelText('Amount'), text);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expected);
  });

  it.each(['$1,234.567', '1,234', '12.345', '1.2.3', '12 50', ' 1 234,5x6 ', '-5'])(
    'keeps the amount it had when %j is pasted over it',
    (text) => {
      const onChange = jest.fn();
      render(field({ value: '7', onChange }));

      fireEvent.changeText(screen.getByLabelText('Amount'), text);

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Amount').props.value).toBe('7');
    },
  );

  it('shows the thousands apart', () => {
    render(field({ value: '1234567.5' }));

    expect(screen.getByLabelText('Amount').props.value).toBe('1 234 567.5');
  });

  it('keeps the sign out of the accessibility tree', () => {
    render(field({ value: '5' }));

    expect(screen.queryByText('−')).toBeNull();
    expect(screen.getByTestId('amount-sign-slot', { includeHiddenElements: true }).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });

  it('asks the editor to keep its block in view while it has the focus', () => {
    const reveal = { show: jest.fn(), release: jest.fn(), refresh: jest.fn() };
    render(<FieldRevealProvider value={reveal}>{field({})}</FieldRevealProvider>);
    expect(reveal.show).not.toHaveBeenCalled();

    fireEvent(screen.getByLabelText('Amount'), 'focus');
    expect(reveal.show).toHaveBeenCalledTimes(1);

    fireEvent(screen.getByLabelText('Amount'), 'blur');
    expect(reveal.release).toHaveBeenCalledWith(reveal.show.mock.calls[0][0]);
  });
});
