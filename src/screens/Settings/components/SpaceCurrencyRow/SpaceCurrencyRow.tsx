import { useState } from 'react';

import type { Space } from '@api/dto';
import ConfirmationSheet from '@components/ConfirmationSheet/ConfirmationSheet';
import CurrencySheet from '@components/CurrencySheet/CurrencySheet';
import { useCurrencyOptions } from '@hooks';
import { currencySymbol } from '@shared/utils/currency';

import { ListRow } from '@components';
import useCurrencyChange from './useCurrencyChange';

interface Props {
  space: Space;
}

// The owner relabels the space's currency; members see it read-only.
const SpaceCurrencyRow = ({ space }: Props) => {
  const isOwner = space.role === 'owner';
  const { currencies, isLoading, hasError, retry } = useCurrencyOptions();
  const [isPicking, setPicking] = useState(false);
  const { ask, confirmation } = useCurrencyChange(space);

  return (
    <>
      <ListRow
        icon="currency"
        label="Space currency"
        sub={isOwner ? null : 'Only the owner can change it'}
        value={`${currencySymbol(space.currency.code)} ${space.currency.code}`}
        onPress={isOwner ? () => setPicking(true) : undefined}
        accessibilityLabel={
          isOwner ? `Space currency: ${space.currency.name}. Change` : `Space currency: ${space.currency.name}`
        }
      />

      {isOwner && (
        <CurrencySheet
          isVisible={isPicking}
          currencies={currencies}
          selectedId={space.currency.id}
          selectedMark="Current"
          title="Space currency"
          description={`For “${space.name}”. Every amount keeps its number.`}
          isLoading={isLoading}
          hasError={hasError}
          onRetry={retry}
          onSelect={(currency) => {
            setPicking(false);
            if (currency.id !== space.currency.id) ask(currency);
          }}
          onClose={() => setPicking(false)}
        />
      )}

      <ConfirmationSheet confirmation={confirmation} />
    </>
  );
};

export default SpaceCurrencyRow;
