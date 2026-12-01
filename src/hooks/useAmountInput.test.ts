import { act, renderHook } from '@testing-library/react-native';

import useAmountInput from './useAmountInput';

const renderInput = (initial: string) => {
  const onChange = jest.fn();
  const { result, rerender } = renderHook((value: string) => useAmountInput(value, onChange), {
    initialProps: initial,
  });

  return {
    onChange,
    result,
    // The field takes the value it was told, as both editors do.
    type: (text: string) => {
      act(() => result.current.onChangeText(text));
      if (onChange.mock.lastCall) rerender(onChange.mock.lastCall[0]);
    },
  };
};

it('types, groups and deletes an amount a key at a time', () => {
  const { result, type } = renderInput('');
  const shown = ['1', '12', '123', '1234', '1 2345', '12 345.', '12 345.6', '12 345.67'].map((text) => {
    type(text);
    return result.current.value;
  });
  expect(shown).toEqual(['1', '12', '123', '1 234', '12 345', '12 345.', '12 345.6', '12 345.67']);

  type('12 345.678');
  expect(result.current.value).toBe('12 345.67');

  type('12 345.6');
  type('12 345.');
  type('12 345');
  type('12 34');
  expect(result.current.value).toBe('1 234');
  type('');
  expect(result.current.value).toBe('');
});

it('keeps a key typed before the field took the regrouped text', () => {
  const { result, type } = renderInput('1234');

  type('1 2345');
  expect(result.current.value).toBe('12 345');
  type('1 23456');
  expect(result.current.value).toBe('123 456');
  type('1 234567');
  expect(result.current.value).toBe('1 234 567');
});

it('says nothing of text that is no amount', () => {
  const { result, onChange, type } = renderInput('50');

  type('1,234');
  expect(onChange).not.toHaveBeenCalled();
  expect(result.current.value).toBe('50');

  type('505');
  expect(result.current.value).toBe('505');
});
