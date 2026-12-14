import { useCallback, useEffect, useMemo, useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';

import Icon from '@components/Icon/Icon';
import FrameScrollView from '@components/ScreenFrame/FrameScrollView';
import ScreenFrame from '@components/ScreenFrame/ScreenFrame';
import CategoryTile, { useCategoryColumns } from '@screens/TransactionEditor/components/CategoryTile/CategoryTile';
import SectionLoad, { listLoad } from '@screens/TransactionEditor/components/SectionLoad/SectionLoad';
import { useEditorFlow, useTheme, useThemedStyles } from '@hooks';
import { useAppDispatch, useSpaceArg } from '@redux/hooks';
import { useGetCategoriesQuery } from '@redux/state/category/api';
import { getActiveCategories } from '@redux/state/category/selectors';
import { categoryPicked } from '@redux/state/transactionFlow/slice';
import { ScreenNames, TransactionType } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import removeRoute from '@navigation/removeRoute';

import createStyles from './style';

const SEARCH_THRESHOLD = 16;

interface Props extends RootStackScreenProps<ScreenNames.TRANSACTION_CATEGORIES_SCREEN> {}

// Every active category of the draft's type, over the form. A tap picks it for that draft and goes back; Back leaves
// the draft as it was. The route leaves by itself once the flow ended; a category made here takes it along (the
// editor screen removes both).
const TransactionCategoriesScreen = ({ navigation, route }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const dispatch = useAppDispatch();
  const columns = useCategoryColumns();
  const { flow, getFlow } = useEditorFlow(route.params.spaceId);
  const categoriesQuery = useGetCategoriesQuery(useSpaceArg());
  const { currentData } = categoriesQuery;
  const load = listLoad(categoriesQuery);
  const { incomes, expenses } = useMemo(() => getActiveCategories(currentData), [currentData]);
  const [query, setQuery] = useState('');

  // The last draft stays on screen while the route animates away.
  const [lastDraft, setLastDraft] = useState(flow?.draft ?? null);
  if (flow?.draft && flow.draft !== lastDraft) setLastDraft(flow.draft);
  const draft = flow?.draft ?? lastDraft;

  const isIncome = draft?.transactionType === TransactionType.INCOME;
  const typeWord = isIncome ? 'income' : 'expense';
  const categories = isIncome ? incomes : expenses;
  const needle = query.trim().toLowerCase();
  const shown = needle ? categories.filter(({ name }) => name.toLowerCase().includes(needle)) : categories;

  // A second tap, or one landing as the screen leaves, must not act on the form below.
  const getIdleFlow = useCallback(() => {
    const current = getFlow();
    return current && !current.isSaving && navigation.isFocused() ? current : null;
  }, [getFlow, navigation]);

  const isLeaving = !flow;
  useEffect(() => {
    if (isLeaving && navigation.getState().routes.some(({ key }) => key === route.key)) {
      removeRoute(navigation, route.key);
    }
  }, [isLeaving, navigation, route.key]);

  const pick = (categoryId: number) => {
    const current = getIdleFlow();
    if (!current) return;

    dispatch(categoryPicked({ draftId: current.draftId, categoryId }));
    navigation.goBack();
  };

  const createCategory = () => {
    const current = getIdleFlow();
    if (!current?.draft) return;

    Keyboard.dismiss();
    navigation.navigate(ScreenNames.CATEGORY_EDITOR_SCREEN, {
      spaceId: route.params.spaceId,
      transactionType: current.draft.transactionType,
      draft: { draftId: current.draftId, listKey: route.key },
    });
  };

  return (
    <ScreenFrame
      header={{
        title: isIncome ? 'Income categories' : 'Expense categories',
        onBack: () => navigation.isFocused() && navigation.goBack(),
        backLabel: 'Back to the form',
        trailing: load === 'ready' && <Text style={styles.count}>{categories.length}</Text>,
      }}
    >
      <FrameScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {load !== 'ready' && <SectionLoad load={load} name="categories" onRetry={categoriesQuery.refetch} />}

        {categories.length > SEARCH_THRESHOLD && (
          <View style={styles.search}>
            <Icon name="search" size={16} color={colors.muted} strokeWidth={1.8} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search categories"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search categories"
            />
          </View>
        )}

        {shown.length === 0 && needle !== '' && (
          <Text style={styles.noMatches}>
            No {typeWord} categories match “{query.trim()}”
          </Text>
        )}

        {load === 'ready' && (
          <View style={styles.grid}>
            {shown.map((category) => (
              <CategoryTile
                key={category.id}
                name={category.name}
                icon={category.icon}
                color={category.color}
                columns={columns}
                isSelected={category.id === draft?.categoryId}
                onPress={() => pick(category.id)}
              />
            ))}

            {needle === '' && (
              <CategoryTile name="New" icon="plus" columns={columns} isAction onPress={createCategory} />
            )}
          </View>
        )}

        {load === 'ready' && (
          <Text style={styles.note}>Only {typeWord} categories are shown. Archived ones stay hidden here.</Text>
        )}
      </FrameScrollView>
    </ScreenFrame>
  );
};

export default TransactionCategoriesScreen;
