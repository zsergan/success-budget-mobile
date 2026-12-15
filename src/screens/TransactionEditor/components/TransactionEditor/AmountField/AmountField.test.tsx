import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { FieldRevealProvider } from '@components/RootLayout/FieldReveal';

import AmountField from './AmountField';
import { amountFontSize, amountInputHeight } from './style';

type FieldProps = Partial<Parameters<typeof AmountField>[0]>;

const field = (props: FieldProps) => (
  <AmountField value="" onChange={jest.fn()} autoFocus={false} typeColor="#c00" currencyCode="USD" {...props} />
);

const inputHeight = () => StyleSheet.flatten(screen.getByLabelText('Amount').props.style).height;

describe('AmountField', () => {
  it.each([
    ['an expense', '#c00'],
    ['an income', '#0a0'],
  ])('draws %s as digits only, in the type colour, from the start of the row', (_, typeColor) => {
    render(field({ value: '1234.5', typeColor }));

    const input = screen.getByLabelText('Amount');
    expect(screen.queryByText(/[+−-]/, { includeHiddenElements: true })).toBeNull();
    expect(input.props.value).toBe('1 234.5');
    expect(StyleSheet.flatten(input.props.style).color).toBe(typeColor);
    expect(input.parent?.parent?.children[0] === input.parent).toBe(true);
  });

  it('keeps the input one height from empty through every tier and back to empty', () => {
    render(field({}));
    const height = inputHeight();

    ['1', '1234567', '1234567890.5', ''].forEach((value) => {
      screen.rerender(field({ value }));
      expect(inputHeight()).toBe(height);
    });
    screen.rerender(field({ value: '', typeColor: '#0a0' }));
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
