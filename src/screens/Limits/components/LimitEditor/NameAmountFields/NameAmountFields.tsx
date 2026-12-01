import { Text, View } from 'react-native';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Controller, useController, type Control } from 'react-hook-form';

import { Icon } from '@components';
import { useAmountInput, useTheme, useThemedStyles } from '@hooks';
import type { LimitFormValues } from '../limitSchema';

import createStyles from './style';
import { currencySymbol } from '@shared/utils/currency';

interface Props {
  control: Control<LimitFormValues>;
  isGroup: boolean;
  isTotal: boolean;
  currencyCode?: string;
  onNameChange: (value: string) => void;
  spentHint?: string;
  // The sheet shows its Done above the number pad while the amount has focus.
  onAmountFocusChange?: (isFocused: boolean) => void;
}

const NameAmountFields = ({
  control,
  isGroup,
  isTotal,
  currencyCode,
  onNameChange,
  spentHint,
  onAmountFocusChange,
}: Props) => {
  const { scheme, colorTheme } = useTheme();
  const { colors } = colorTheme;
  const styles = useThemedStyles(createStyles);
  const {
    field: { value: amount, onChange: onAmountChange },
    fieldState: { error: amountError },
  } = useController({ name: 'amount', control });
  const amountProps = useAmountInput(amount ?? '', onAmountChange);

  return (
    <>
      {isGroup && (
        <View style={styles.nameSection}>
          <Text style={styles.sectionLabel}>Limit name</Text>

          <Controller
            name="name"
            control={control}
            render={({ field: { value }, fieldState: { error } }) => (
              <>
                <View style={[styles.nameBox, !!error && styles.nameBoxWithError]}>
                  <BottomSheetTextInput
                    keyboardAppearance={scheme}
                    style={styles.nameInput}
                    value={value}
                    onChangeText={onNameChange}
                  />

                  <Text style={styles.nameHint}>auto from categories</Text>
                </View>

                {error && <Text style={styles.nameError}>{error.message}</Text>}
              </>
            )}
          />
        </View>
      )}

      <View style={styles.hero}>
        <Text style={styles.heroLabel}>{isTotal ? 'All expenses this month' : 'Monthly limit'}</Text>

        <View style={styles.heroRow}>
          <BottomSheetTextInput
            keyboardAppearance={scheme}
            {...amountProps}
            placeholder="0"
            placeholderTextColor={colors.muted}
            inputMode="decimal"
            style={styles.heroAmount}
            onFocus={() => onAmountFocusChange?.(true)}
            onBlur={() => onAmountFocusChange?.(false)}
          />

          {currencyCode && <Text style={styles.heroCurrency}>{currencySymbol(currencyCode)}</Text>}
        </View>

        <Text style={[styles.heroSub, !!amountError && styles.heroSubError]}>
          {amountError?.message ??
            (isTotal
              ? 'Cap for every expense in the space, whoever it’s assigned to'
              : 'Counted across the whole space, whoever it’s assigned to')}
        </Text>
      </View>

      {spentHint && (
        <View style={styles.spentContext}>
          <Icon name="info" size={16} color={colors.muted} strokeWidth={1.9} />

          <Text style={styles.spentContextText}>{spentHint}</Text>
        </View>
      )}
    </>
  );
};

export default NameAmountFields;
