import { groupAmountInput, readAmountInput } from './amountInput';

describe('readAmountInput', () => {
  it.each([
    ['1,234.50', '1234.50'],
    ['1.234,50', '1234.50'],
    ['1.234.567', '1234567'],
    ['1,234,567.5', '1234567.5'],
    ['1 234,50', '1234.50'],
    ['1\u00A0234,50', '1234.50'],
    ['1\u202F234\u202F567', '1234567'],
    ["1'234.05", '1234.05'],
    ['1’234.05', '1234.05'],
    ['1234.50', '1234.50'],
    ['12,5', '12.5'],
    ['1,234.', '1234.'],
    ['$1,234.50', '1234.50'],
    ['1.234,50 €', '1234.50'],
  ])('reads a pasted %j as %s', (text, expected) => {
    expect(readAmountInput(text)).toBe(expected);
  });

  it.each([
    ['', ''],
    ['  ', ''],
    ['.', '0.'],
    [',', '0.'],
    ['0.', '0.'],
    ['.5', '0.5'],
    ['5.', '5.'],
    ['5.0', '5.0'],
    ['007', '7'],
    ['00', '0'],
    ['1234', '1234'],
  ])('keeps %j as %j while typing', (text, expected) => {
    expect(readAmountInput(text)).toBe(expected);
  });

  it.each([
    // Too precise, or a thousand: either way not for the field to choose.
    ...['1,234', '1.234', '12.345', '$1,234.567', '1.234,567', '.123'],
    ...['1.2.3', '1,234,5', '12,34.50', '1,23,456', '0,123.45', '1234,567.00', '1.234.567.', '1..5', '1,.5'],
    ...['12 50', '1 23', '1  234', '1 234 5', '1 234,567.50', '1 234,567', "1'23"],
    ...['-5', '−5', '(5)', '1e3', '5k', '12a', '12a3-4', '1 234,5x6', '1$5', '$', 'USD 5'],
  ])('refuses %j', (text) => {
    expect(readAmountInput(text)).toBeNull();
  });

  it.each([
    ['1 2345', '1 234', '12345'],
    ['1 34 567', '1 234 567', '134567'],
    ['1234 567', '1 234 567', '1234567'],
    ['1 23', '1 234', '123'],
    ['12 3,45', '12 345', '123.45'],
    ['1 234 567.', '1 234 567', '1234567.'],
    ['51 234', '1 234', '51234'],
    ['1 99.5', '1 234.50', '199.5'],
    ['', '1 234', ''],
  ])('reads %j edited from %j as %s', (text, before, expected) => {
    expect(readAmountInput(text, [before])).toBe(expected);
  });

  it.each([
    ['1, 234', '1 234'],
    ['1. 234 567', '1 234 567'],
    ['12.345', '12.34'],
    ['12.5.', '12.5'],
    ['1 234 ,50', '1 234'],
    ['5 0', '5'],
    // A double tap selects only "234.50", and the paste goes next to the "1".
    ['1 1.234,50', '1 234.50'],
    ['1 1,234.50', '1 234.50'],
    ['1 1.234.567', '1 234.50'],
    ['1 1 234,50', '1 234.50'],
    ['1 2 50', '1 234.50'],
  ])('refuses %j edited from %j', (text, before) => {
    expect(readAmountInput(text, [before])).toBeNull();
  });
});

describe('groupAmountInput', () => {
  it.each([
    ['1234567', '1 234 567'],
    ['1234567.5', '1 234 567.5'],
    ['999', '999'],
    ['1000.', '1 000.'],
    ['', ''],
  ])('shows "%s" as "%s"', (value, expected) => {
    expect(groupAmountInput(value)).toBe(expected);
  });

  it('reads back as the same amount', () => {
    expect(readAmountInput(groupAmountInput('1234567.89'))).toBe('1234567.89');
  });
});
