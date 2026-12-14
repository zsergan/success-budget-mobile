import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { Controller } from 'react-hook-form';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CategoryModel } from '@api/models';
import { toBackendIcon } from '@api/models';
import Banner from '@components/Banner/Banner';
import { Button } from '@components/Buttons';
import CategoryIconBox from '@components/CategoryIconBox/CategoryIconBox';
import ConfirmationSheet from '@components/ConfirmationSheet/ConfirmationSheet';
import Icon from '@components/Icon/Icon';
import RootLayout from '@components/RootLayout/RootLayout';
import { useRevealWhileFocused } from '@components/RootLayout/FieldReveal';
import type { SegmentOption } from '@components/SegmentedControl/SegmentedControl';
import SegmentedControl from '@components/SegmentedControl/SegmentedControl';
import { useConfirmAction, useConfirmation, useEditorFlow, useTheme, useThemedStyles } from '@hooks';
import useKeyboardHeight from '@hooks/useKeyboardHeight';
import removeRoute from '@navigation/removeRoute';
import { useAppDispatch, useAppSelector, useAppStore, useSpaceArg } from '@redux/hooks';
import { useGetCategoriesQuery } from '@redux/state/category/api';
import { selectCurrentSpaceId } from '@redux/state/space/selectors';
import { categoryCreated } from '@redux/state/transactionFlow/slice';
import type { CustomColor } from '@shared/categoryColors';
import { categoryColorName } from '@shared/categoryColors';
import type { ScreenNames } from '@shared/enums';
import { TransactionType } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import ColorPicker from './components/ColorPicker/ColorPicker';
import DeleteCategoryDialog from './components/DeleteCategoryDialog/DeleteCategoryDialog';
import IconPicker from './components/IconPicker/IconPicker';
import useCategoryEditorForm, { NAME_MAX_LENGTH } from './hooks/useCategoryEditorForm';

import createStyles, { FOOTER_TOP } from './style';

const TYPE_OPTIONS: SegmentOption<TransactionType>[] = [
  { value: TransactionType.EXPENSE, label: 'Expense', icon: 'expense' },
  { value: TransactionType.INCOME, label: 'Income', icon: 'income' },
];

const TYPE_LABEL: Record<TransactionType, string> = {
  [TransactionType.EXPENSE]: 'Expense',
  [TransactionType.INCOME]: 'Income',
};

type Leaving = 'saved' | 'discarded' | 'deleted';

interface Props extends RootStackScreenProps<ScreenNames.CATEGORY_EDITOR_SCREEN> {}

const findCategory = (categories: ReturnType<typeof useGetCategoriesQuery>['currentData'], id: number) =>
  categories && [...categories.expenses, ...categories.incomes, ...categories.archived].find((c) => c.id === id);

// New and Edit category as a pushed screen, from Categories or from a transaction's form. The route is one opening:
// once it has left the stack, a late answer to its save changes neither the draft nor the stack.
const CategoryEditorScreen = ({ navigation, route }: Props) => {
  const { spaceId, categoryId, transactionType, draft } = route.params;
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const currentSpaceId = useAppSelector(selectCurrentSpaceId);
  const { currentData } = useGetCategoriesQuery(useSpaceArg());
  const { flow } = useEditorFlow(spaceId);

  // The category stays as last seen while the screen leaves after a delete.
  const found = categoryId === undefined ? undefined : findCategory(currentData, categoryId);
  const [lastFound, setLastFound] = useState(found);
  if (found && found !== lastFound) setLastFound(found);
  const category = found ?? lastFound;

  const [leaving, setLeaving] = useState<Leaving | null>(null);
  // The space it was opened in, or the draft it was opened for, has gone: the screen goes with it.
  const isOrphaned = currentSpaceId !== spaceId || (!!draft && flow?.draftId !== draft.draftId);
  const isOrphanedRef = useRef(isOrphaned);
  isOrphanedRef.current = isOrphaned;
  const mustLeave = leaving !== null || isOrphaned;

  const isOnStack = useCallback(
    () => navigation.getState().routes.some(({ key }) => key === route.key),
    [navigation, route.key],
  );

  const handleSaved = useCallback(
    (saved: CategoryModel) => {
      if (!isOnStack() || isOrphanedRef.current || selectCurrentSpaceId(store.getState()) !== spaceId) return;

      if (draft) {
        dispatch(
          categoryCreated({ draftId: draft.draftId, categoryId: saved.id, transactionType: saved.transactionType }),
        );
      }
      setLeaving('saved');
    },
    [isOnStack, store, spaceId, draft, dispatch],
  );

  // After the guard below has let go. A category saved from the full category list takes that list with it, so the
  // form comes back in one step; anything pushed over this route by something else stays.
  useEffect(() => {
    if (!mustLeave || !isOnStack()) return;

    const { routes } = navigation.getState();
    const index = routes.findIndex(({ key }) => key === route.key);
    const takesList = leaving === 'saved' && !!draft?.listKey && routes[index - 1]?.key === draft.listKey;
    removeRoute(navigation, route.key, takesList ? 2 : 1);
  }, [mustLeave, leaving, isOnStack, navigation, route.key, draft]);

  if (categoryId !== undefined && !category) return null;

  return (
    <CategoryEditorForm
      spaceId={spaceId}
      category={category}
      transactionType={transactionType}
      isFromTransaction={!!draft}
      mustLeave={mustLeave}
      onSaved={handleSaved}
      onLeave={setLeaving}
      navigation={navigation}
    />
  );
};

interface FormProps {
  spaceId: number;
  category?: CategoryModel;
  transactionType: TransactionType;
  isFromTransaction: boolean;
  mustLeave: boolean;
  onSaved: (category: CategoryModel) => void;
  onLeave: (reason: Leaving) => void;
  navigation: Props['navigation'];
}

const CategoryEditorForm = ({
  spaceId,
  category,
  transactionType: initialType,
  isFromTransaction,
  mustLeave,
  onSaved,
  onLeave,
  navigation,
}: FormProps) => {
  const { scheme, colorTheme } = useTheme();
  const { colors } = colorTheme;
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const isKeyboardUp = useKeyboardHeight() > 0;
  const deletion = useConfirmAction<CategoryModel>();
  const { lock: discardLock, confirmation: discardConfirmation } = useConfirmation();
  const { isNewCategory, control, watch, onSubmit, isSubmitDisabled, isSubmitting, hasChanges, submitError } =
    useCategoryEditorForm({ spaceId, category, defaultTransactionType: initialType, onSaved });

  const name = watch('name');
  const transactionType = watch('transactionType');
  const icon = watch('icon');
  const color = watch('color');
  // While a custom colour is being picked, the previews show it; the draft keeps its own until Apply.
  const [pickedColor, setPickedColor] = useState<CustomColor | null>(null);
  const shownColor = pickedColor ?? color;

  const nameRef = useRef<View>(null);
  const [isNameFocused, setNameFocused] = useState(false);
  const nameReveal = useRevealWhileFocused(nameRef, isNameFocused);

  const transactionCount = category?.transactionCount ?? 0;
  const countText =
    transactionCount === 0
      ? 'No transactions yet'
      : `${transactionCount} transaction${transactionCount === 1 ? '' : 's'}`;

  const previewSub = isNewCategory
    ? `${TYPE_LABEL[transactionType]} · ${categoryColorName(color)} · ${toBackendIcon(icon)} icon`
    : `${TYPE_LABEL[transactionType]} · ${countText}${category?.limit ? ` · in «${category.limit.name ?? 'group'}» limit` : ''}`;

  const isDeletionOpen = deletion.target !== null;

  // Back, however it is asked for, first closes an open delete question, and waits while a save or delete runs;
  // otherwise it asks before it drops changes.
  const handleBack = () => {
    if (isDeletionOpen) {
      deletion.cancel();
      return;
    }
    if (isSubmitting) return;

    discardLock.ask((settle) => ({
      title: 'Discard changes?',
      description: isNewCategory
        ? 'This category won’t be created.'
        : 'Your changes to this category won’t be saved. It stays as it was.',
      primaryAction: {
        label: 'Discard changes',
        tone: 'danger',
        onPress: () => {
          if (settle()) onLeave('discarded');
        },
      },
      secondaryAction: { label: 'Keep editing', onPress: () => settle() },
      onCancel: () => settle(),
    }));
  };

  const mustAsk = !mustLeave && (hasChanges || isSubmitting || isDeletionOpen);
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !mustAsk });
  }, [navigation, mustAsk]);
  usePreventRemove(mustAsk, handleBack);

  const footer = (
    <View style={[styles.footer, { paddingBottom: isKeyboardUp ? FOOTER_TOP : Math.max(bottom, FOOTER_TOP) }]}>
      {submitError && <Banner tone="danger" text={submitError} />}

      <Button
        title={isNewCategory ? 'Create category' : 'Save changes'}
        busyTitle="Saving…"
        isLoading={isSubmitting}
        disabled={isSubmitDisabled && !isSubmitting}
        onPress={onSubmit}
      />
    </View>
  );

  return (
    <>
      <RootLayout
        scrollable
        edges={['top', 'left', 'right']}
        contentContainerStyle={styles.container}
        header={{
          title: isNewCategory ? 'New category' : 'Edit category',
          onBack: isSubmitting || deletion.isPending ? undefined : () => navigation.goBack(),
          backLabel: isFromTransaction ? 'Back to the transaction' : 'Back to Categories',
        }}
        footer={footer}
      >
        <View style={styles.preview}>
          <CategoryIconBox icon={icon} color={shownColor} size={56} />

          <View style={styles.previewText}>
            <Text style={styles.previewName} numberOfLines={1}>
              {name || 'New category'}
            </Text>

            <Text style={styles.previewSub} numberOfLines={1}>
              {previewSub}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Name</Text>

          <Controller
            name="name"
            control={control}
            render={({ field: { onChange, value, onBlur }, fieldState: { error } }) => (
              <View ref={nameRef} onLayout={nameReveal.onLayout}>
                <View
                  style={[styles.nameField, isNameFocused && styles.nameFieldFocused, !!error && styles.nameFieldError]}
                >
                  <TextInput
                    keyboardAppearance={scheme}
                    style={styles.nameInput}
                    value={value}
                    onChangeText={(text) => onChange(text.slice(0, NAME_MAX_LENGTH))}
                    onFocus={() => setNameFocused(true)}
                    onBlur={() => {
                      setNameFocused(false);
                      onBlur();
                    }}
                    placeholder="My category"
                    placeholderTextColor={colors.muted}
                    maxLength={NAME_MAX_LENGTH}
                    returnKeyType="done"
                    accessibilityLabel="Name"
                  />

                  <Text style={styles.nameCount}>
                    {value.length}/{NAME_MAX_LENGTH}
                  </Text>
                </View>

                {error && <Text style={styles.nameError}>{error.message}</Text>}
              </View>
            )}
          />
        </View>

        {isNewCategory ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Type</Text>

            <Controller
              name="transactionType"
              control={control}
              render={({ field: { onChange, value } }) => (
                <SegmentedControl
                  options={TYPE_OPTIONS}
                  value={value}
                  onChange={onChange}
                  accessibilityLabel="Category type"
                />
              )}
            />

            <View style={styles.typeHint}>
              <Icon name="alert" size={14} color={colors.accentText} strokeWidth={1.9} />

              <Text style={styles.typeHintText}>
                Set once. After saving you can rename this category, change its icon and colour — but never switch it
                between expense and income.
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.lockedLabelRow}>
              <Text style={styles.sectionLabel}>Type</Text>

              <View style={styles.lockedBadge}>
                <Text style={styles.lockedBadgeText}>LOCKED</Text>
              </View>
            </View>

            <View style={styles.lockedBox}>
              <Icon name="lock" size={18} color={colors.muted} strokeWidth={1.8} />

              <Text style={styles.lockedBoxText}>{TYPE_LABEL[transactionType]}</Text>
            </View>

            <View style={styles.typeHint}>
              <Icon name="alert" size={14} color={colors.muted} strokeWidth={1.9} />

              <Text style={styles.typeHintText}>
                {transactionCount === 0
                  ? 'No transactions are filed under this category yet, but its type still stays fixed — create a new category instead if you need the other type.'
                  : `${transactionCount} transaction${transactionCount === 1 ? ' is' : 's are'} already filed as ${transactionType === TransactionType.EXPENSE ? 'expenses' : 'income'} under this category. Flipping the type would rewrite their sign, so it stays fixed — create a new ${transactionType === TransactionType.EXPENSE ? 'income' : 'expense'} category instead.`}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabel}>Colour</Text>
            <Text style={styles.colorName} numberOfLines={1}>
              {categoryColorName(color)}
            </Text>
          </View>

          <Controller
            name="color"
            control={control}
            render={({ field: { onChange, value } }) => (
              <ColorPicker
                value={value}
                saved={category?.color}
                icon={icon}
                onChange={onChange}
                onPreview={setPickedColor}
              />
            )}
          />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabel}>Icon</Text>
            <Text style={styles.iconNote}>35 icons</Text>
          </View>

          <Controller
            name="icon"
            control={control}
            render={({ field: { onChange, value } }) => (
              <IconPicker value={value} color={shownColor} onChange={onChange} />
            )}
          />
        </View>

        {!isNewCategory && category && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => deletion.open(category)}
            disabled={isSubmitting}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Icon name="trash" size={16} color={colors.danger} strokeWidth={1.9} />
            <Text style={styles.deleteButtonText}>Delete category</Text>
          </TouchableOpacity>
        )}
      </RootLayout>

      <DeleteCategoryDialog deletion={deletion} onDone={() => onLeave('deleted')} />

      <ConfirmationSheet confirmation={discardConfirmation} />
    </>
  );
};

export default CategoryEditorScreen;
