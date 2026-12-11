import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';

import type { LimitModel } from '@api/models';
import { Icon, SegmentedControl } from '@components';
import KeyboardDoneButton from '@components/Form/KeyboardDoneButton/KeyboardDoneButton';
import useKeyboardHeight from '@hooks/useKeyboardHeight';
import { useTheme, useThemedStyles } from '@hooks';
import { useAppSelector, useSpaceArg } from '@redux/hooks';
import { useGetCategoriesQuery } from '@redux/state/category/api';
import { getActiveCategories } from '@redux/state/category/selectors';
import { useGetLimitsQuery } from '@redux/state/limit/api';
import { EMPTY_LIMITS, findLimitForCategory } from '@redux/state/limit/selectors';
import { selectCurrentSpaceCurrencyCode } from '@redux/state/space/selectors';
import { formatCurrencyAmount } from '@shared/utils';
import type { LimitScope } from './types';
import { getCommittedTotal, isOverCommitted } from './allocation';
import NameAmountFields from './NameAmountFields/NameAmountFields';
import CategoryPicker from './CategoryPicker/CategoryPicker';
import AllocationDisplay from './AllocationDisplay/AllocationDisplay';
import ActionRow from './ActionRow/ActionRow';
import useLimitEditorForm from './useLimitEditorForm';

import createStyles from './style';

const SCOPES: { value: LimitScope; label: string }[] = [
  { value: 'category', label: 'One category' },
  { value: 'group', label: 'Group' },
  { value: 'total', label: 'Monthly total' },
];

interface Props {
  limit?: LimitModel;
  initialScope?: LimitScope;
  onRequestDelete?: (limit: LimitModel) => void;
}

const LimitEditorSheet = ({ limit, initialScope, onRequestDelete }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const isKeyboardUp = useKeyboardHeight() > 0;
  const [isAmountFocused, setAmountFocused] = useState(false);
  const spaceArg = useSpaceArg();
  const { currentData: categories } = useGetCategoriesQuery(spaceArg);
  const { expenses } = getActiveCategories(categories);
  const { total, categoryLimits } = useGetLimitsQuery(spaceArg).currentData ?? EMPTY_LIMITS;
  const currencyCode = useAppSelector(selectCurrentSpaceCurrencyCode);

  const {
    control,
    watch,
    setScope,
    toggleCategory,
    onNameChange,
    onSubmit,
    canSubmit,
    errors,
    submitError,
    closeBottomSheet,
  } = useLimitEditorForm({
    limit,
    initialScope,
    activeCategoryIds: categories && expenses.map((category) => category.id),
  });

  const scope = watch('scope');
  const categoryIds = watch('categoryIds');
  const name = watch('name');

  const namesById = Object.fromEntries(expenses.map((category) => [category.id, category.name]));
  const claimedElsewhere = new Set(
    expenses
      .filter((category) => {
        const owner = findLimitForCategory(categoryLimits, category.id);

        return owner !== undefined && owner.id !== limit?.id;
      })
      .map((category) => category.id),
  );

  const selectedNames = categoryIds.map((id) => namesById[id]).filter(Boolean);
  const isEdit = !!limit;
  const sheetTitle =
    scope === 'total'
      ? 'Monthly total'
      : isEdit
        ? `Edit «${scope === 'group' ? name : selectedNames[0]}»`
        : 'New limit';

  const isTotal = scope === 'total';
  const isGroup = scope === 'group';

  const committedTotal = getCommittedTotal(categoryLimits);
  const overCommitted = isOverCommitted(committedTotal, total ?? undefined);

  const spentHint =
    isEdit && limit && limit.spent > 0
      ? `${formatCurrencyAmount(limit.spent, currencyCode)} already spent this month — editing moves the threshold only, history stays.`
      : undefined;

  // Pinned at the sheet's bottom while the keyboard is down; with it up, it ends the form instead of riding on it.
  const actionRow = (
    <ActionRow
      isInline={isKeyboardUp}
      onDeletePress={
        isEdit && limit && onRequestDelete
          ? () => {
              closeBottomSheet();
              onRequestDelete(limit);
            }
          : undefined
      }
      canSubmit={canSubmit}
      saveLabel={isEdit ? 'Save changes' : isTotal ? 'Set monthly total' : 'Create limit'}
      onSubmit={onSubmit}
      error={submitError}
    />
  );

  return (
    <View style={styles.root}>
      <View style={styles.topBlock}>
        <View style={styles.handle} />

        <View style={styles.header}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {sheetTitle}
          </Text>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => closeBottomSheet()}
            activeOpacity={0.6}
            hitSlop={8}
          >
            <Icon name="close" size={14} color={colors.text} strokeWidth={2.1} />
          </TouchableOpacity>
        </View>

        <SegmentedControl
          options={SCOPES}
          value={scope}
          onChange={setScope}
          accessibilityLabel="Limit scope"
          style={styles.scope}
        />
      </View>

      <BottomSheetScrollView
        style={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <NameAmountFields
            control={control}
            isGroup={isGroup}
            isTotal={isTotal}
            currencyCode={currencyCode}
            onNameChange={onNameChange}
            spentHint={spentHint}
            onAmountFocusChange={setAmountFocused}
          />

          {!isTotal && (
            <CategoryPicker
              categories={expenses}
              categoryIds={categoryIds}
              claimedElsewhere={claimedElsewhere}
              isGroup={isGroup}
              error={errors.categoryIds?.message}
              onToggleCategory={(categoryId) => toggleCategory(categoryId, namesById)}
            />
          )}

          {isTotal && categoryLimits.length > 0 && (
            <AllocationDisplay
              categoryLimits={categoryLimits}
              committedTotal={committedTotal}
              overCommitted={overCommitted}
              total={total ?? undefined}
              currencyCode={currencyCode}
            />
          )}
        </View>

        {isKeyboardUp && actionRow}
      </BottomSheetScrollView>

      {!isKeyboardUp && actionRow}

      {isKeyboardUp && isAmountFocused && <KeyboardDoneButton />}
    </View>
  );
};

export default LimitEditorSheet;
