import { useRef } from 'react';

import { groupAmountInput, readAmountInput } from '@shared/utils/amountInput';

// The text props of an amount field that keeps `value` plain and shows its thousands apart. Text that is no amount is
// dropped: without an onChange, the input goes back to its value.
const useAmountInput = (value: string, onChange: (value: string) => void) => {
  const shown = groupAmountInput(value.trim());
  // With fast typing, the next key can land in the text of the last one, before the field has taken `shown`.
  const lastTextRef = useRef(shown);

  const onChangeText = (text: string) => {
    const next = readAmountInput(text, [shown, lastTextRef.current]);
    lastTextRef.current = text;
    if (next !== null) onChange(next);
  };

  return { value: shown, onChangeText };
};

export default useAmountInput;
