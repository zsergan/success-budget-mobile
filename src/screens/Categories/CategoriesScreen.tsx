import { useRef } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import DraggableFlatList from 'react-native-draggable-flatlist';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BottomSheetModal as BottomModal,
  CategoryEditorSheet,
  ChoiceChip,
  EmptyState,
  Icon,
  ScreenFrame,
  SegmentedControl,
  useScreenTopInset,
} from '@components';
import { useConfirmAction, useLayout, useScreenRefresh, useSpaceRefresh, useTheme, useThemedStyles } from '@hooks';
import type { CategoryModel } from '@api/models';
import type { RootStackScreenProps } from '@shared/types';
import type { ScreenNames } from '@shared/enums';
import CategoriesEmptyState from './components/CategoriesEmptyState/CategoriesEmptyState';
import DeleteCategoryDialog from './components/DeleteCategoryDialog/DeleteCategoryDialog';
import CategoryRow from './components/CategoryRow/CategoryRow';
import useCategoryEditor from './hooks/useCategoryEditor';
import type { CategorySegment } from './hooks/useCategoryList';
import useCategoryList from './hooks/useCategoryList';

import createStyles, { listBottomGap } from './style';

interface Props extends RootStackScreenProps<ScreenNames.CATEGORIES_SCREEN> {}

const ARCHIVE_FOOTNOTE =
  'Restoring puts a category back into the picker. It does not re-join limits automatically — add it to a limit again if you want it counted.';

// The fixed controls start below the pinned header, which ScreenFrame draws over them.
const HeaderClearance = () => <View style={{ height: useScreenTopInset() }} />;

const CategoriesScreen = ({ navigation }: Props) => {
  const { scheme, colorTheme } = useTheme();
  const { colors } = colorTheme;
  const styles = useThemedStyles(createStyles);
  const layout = useLayout();
  const { bottom } = useSafeAreaInsets();
  useSpaceRefresh();
  const categoryDeletion = useConfirmAction<CategoryModel>();

  const {
    segment,
    changeSegment,
    counts,
    sortMode,
    toggleSortMode,
    searchQuery,
    setSearchQuery,
    isSearching,
    resultNote,
    list,
    isLoading,
    hasError,
    retry,
    isRefreshing,
    handleReorder,
    handleRestore,
    defaultTransactionType,
  } = useCategoryList();

  const { editorRef, editingCategory, openCreate, openEdit } = useCategoryEditor();

  const isManual = sortMode === 'manual' && segment !== 'archived';
  const listRef = useRef<FlatList<CategoryModel>>(null);
  const { refreshControl } = useScreenRefresh({ scrollRef: listRef, refresh: retry, isBusy: isRefreshing });

  // Inside the list, so an empty result can be pulled to refresh too.
  const isEmpty = list.length === 0;
  const contentStyle = [
    isEmpty ? styles.emptyContent : styles.listContent,
    { paddingBottom: bottom + listBottomGap(layout) },
  ];
  const emptyState = <CategoriesEmptyState segment={segment} isSearching={isSearching} />;

  const handleRequestDelete = (category: CategoryModel) => {
    editorRef.current?.dismiss();
    categoryDeletion.open(category);
  };

  const segmentOptions = (
    [
      { value: 'expenses', label: 'Expenses', count: counts.expenses },
      { value: 'income', label: 'Income', count: counts.income },
      { value: 'archived', label: 'Archived', count: counts.archived },
    ] as const
  ).map((option) => ({ ...option, value: option.value as CategorySegment }));

  const sortChip = segment !== 'archived' && (
    <ChoiceChip
      label={isManual ? 'Manual order' : 'Most used'}
      icon={isManual ? 'list' : 'chart'}
      isSelected={isManual}
      onPress={toggleSortMode}
      isOnGlass
      isFixedSize
      accessibilityRole="button"
      accessibilityLabel={`Sort: ${isManual ? 'Manual order' : 'Most used'}`}
    />
  );

  return (
    <>
      <BottomModal ref={editorRef} fitContent>
        <CategoryEditorSheet
          key={editingCategory?.id ?? 'new'}
          category={editingCategory}
          defaultTransactionType={defaultTransactionType}
          onRequestDelete={handleRequestDelete}
        />
      </BottomModal>

      <DeleteCategoryDialog deletion={categoryDeletion} />

      <ScreenFrame
        style={styles.root}
        edges={['top', 'left', 'right']}
        header={{ title: 'Categories', onBack: () => navigation.goBack(), trailing: sortChip }}
      >
        <HeaderClearance />

        <View style={[styles.searchRow, isSearching && styles.searchRowActive]}>
          <Icon name="search" size={16} color={isSearching ? colors.text : colors.muted} strokeWidth={2} />

          <TextInput
            keyboardAppearance={scheme}
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search categories"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
          />

          {isSearching && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
              <Icon name="close" size={14} color={colors.muted} strokeWidth={2.2} />
            </TouchableOpacity>
          )}
        </View>

        {isSearching && <Text style={styles.resultNote}>{resultNote}</Text>}

        <View style={styles.segmentedWrap}>
          <SegmentedControl
            options={segmentOptions}
            value={segment}
            onChange={changeSegment}
            accessibilityLabel="Categories"
          />
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : hasError ? (
          <EmptyState
            icon="list"
            title="Couldn't load categories"
            description="Check your connection and try again."
            actionLabel="Retry"
            onActionPress={retry}
          />
        ) : isManual ? (
          <DraggableFlatList
            refreshControl={refreshControl}
            // The library wraps the list in its own view, which collapses to no height without flex.
            containerStyle={styles.body}
            style={styles.body}
            keyboardDismissMode="on-drag"
            contentContainerStyle={contentStyle}
            ListEmptyComponent={emptyState}
            data={list}
            keyExtractor={(category) => String(category.id)}
            onDragEnd={({ data }) => handleReorder(data)}
            renderItem={({ item, drag, isActive }) => (
              <CategoryRow category={item} manual isActive={isActive} onDrag={drag} />
            )}
          />
        ) : (
          <FlatList
            ref={listRef}
            refreshControl={refreshControl}
            style={styles.body}
            keyboardDismissMode="on-drag"
            contentContainerStyle={contentStyle}
            ListEmptyComponent={emptyState}
            data={list}
            keyExtractor={(category) => String(category.id)}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) =>
              segment === 'archived' ? (
                <CategoryRow category={item} archived onRestore={() => handleRestore(item)} />
              ) : (
                <CategoryRow category={item} onPress={() => openEdit(item)} />
              )
            }
            ListFooterComponent={
              segment === 'archived' && !isEmpty ? (
                <View style={styles.archiveFootnoteRow}>
                  <Icon name="refresh" size={13} color={colors.muted} strokeWidth={1.9} />
                  <Text style={styles.archiveFootnoteText}>{ARCHIVE_FOOTNOTE}</Text>
                </View>
              ) : null
            }
          />
        )}
      </ScreenFrame>

      {segment !== 'archived' && (
        <View style={styles.fabRoot}>
          <TouchableOpacity style={styles.fab} onPress={openCreate} activeOpacity={0.8}>
            <Icon name="plus" size={24} color={colors.onAccent} strokeWidth={2.4} />
          </TouchableOpacity>
        </View>
      )}
    </>
  );
};

export default CategoriesScreen;
