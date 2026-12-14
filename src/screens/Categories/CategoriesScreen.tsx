import { useRef } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import DraggableFlatList from 'react-native-draggable-flatlist';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BottomSheetModal as BottomModal,
  CategoryEditorSheet,
  ChoiceChip,
  EmptyState,
  Icon,
  ScreenFrame,
  useScreenTopInset,
} from '@components';
import { useConfirmAction, useLayout, useScreenRefresh, useSpaceRefresh, useTheme, useThemedStyles } from '@hooks';
import type { CategoryModel } from '@api/models';
import type { RootStackScreenProps } from '@shared/types';
import type { ScreenNames } from '@shared/enums';
import CategoriesEmptyState from './components/CategoriesEmptyState/CategoriesEmptyState';
import CategoriesHeaderControls from './components/CategoriesHeaderControls/CategoriesHeaderControls';
import { CONTROLS_ESTIMATE } from './components/CategoriesHeaderControls/style';
import DeleteCategoryDialog from './components/DeleteCategoryDialog/DeleteCategoryDialog';
import CategoryRow from './components/CategoryRow/CategoryRow';
import useCategoryEditor from './hooks/useCategoryEditor';
import type { CategorySegment } from './hooks/useCategoryList';
import useCategoryList from './hooks/useCategoryList';

import createStyles, { listBottomGap, listTopGap } from './style';

interface Props extends RootStackScreenProps<ScreenNames.CATEGORIES_SCREEN> {}

const ARCHIVE_FOOTNOTE =
  'Restoring puts a category back into the picker. It does not re-join limits automatically — add it to a limit again if you want it counted.';

interface ListProps {
  list: CategoryModel[];
  segment: CategorySegment;
  isManual: boolean;
  isSearching: boolean;
  isLoading: boolean;
  hasError: boolean;
  isRefreshing: boolean;
  retry: () => void;
  onReorder: (categories: CategoryModel[]) => void;
  onRestore: (category: CategoryModel) => void;
  onOpen: (category: CategoryModel) => void;
}

// The list scrolls under the pinned glass header, which ScreenFrame measures, and under the bottom edge.
const CategoryList = ({
  list,
  segment,
  isManual,
  isSearching,
  isLoading,
  hasError,
  isRefreshing,
  retry,
  onReorder,
  onRestore,
  onOpen,
}: ListProps) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const layout = useLayout();
  const { bottom } = useSafeAreaInsets();
  const topInset = useScreenTopInset();
  const listRef = useRef<FlatList<CategoryModel>>(null);
  const { refreshControl } = useScreenRefresh({
    scrollRef: listRef,
    refresh: retry,
    isBusy: isRefreshing,
    progressViewOffset: topInset,
  });

  // Inside the list, so an empty result can be pulled to refresh too.
  const isEmpty = list.length === 0;
  const contentStyle = [
    isEmpty ? styles.emptyContent : styles.listContent,
    { paddingTop: topInset + listTopGap(layout), paddingBottom: bottom + listBottomGap(layout) },
  ];
  const scrollIndicatorInsets = { top: topInset, bottom };
  const emptyState = <CategoriesEmptyState segment={segment} isSearching={isSearching} />;

  if (isLoading || hasError) {
    return (
      <View style={[styles.body, { paddingTop: topInset + listTopGap(layout) }]}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <EmptyState
            icon="list"
            title="Couldn't load categories"
            description="Check your connection and try again."
            actionLabel="Retry"
            onActionPress={retry}
          />
        )}
      </View>
    );
  }

  if (isManual) {
    return (
      <DraggableFlatList
        refreshControl={refreshControl}
        // The library wraps the list in its own view, which collapses to no height without flex.
        containerStyle={styles.body}
        style={styles.body}
        keyboardDismissMode="on-drag"
        contentContainerStyle={contentStyle}
        scrollIndicatorInsets={scrollIndicatorInsets}
        ListEmptyComponent={emptyState}
        data={list}
        keyExtractor={(category) => String(category.id)}
        onDragEnd={({ data }) => onReorder(data)}
        renderItem={({ item, drag, isActive }) => (
          <CategoryRow category={item} manual isActive={isActive} onDrag={drag} />
        )}
      />
    );
  }

  return (
    <FlatList
      ref={listRef}
      refreshControl={refreshControl}
      style={styles.body}
      keyboardDismissMode="on-drag"
      contentContainerStyle={contentStyle}
      scrollIndicatorInsets={scrollIndicatorInsets}
      ListEmptyComponent={emptyState}
      data={list}
      keyExtractor={(category) => String(category.id)}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) =>
        segment === 'archived' ? (
          <CategoryRow category={item} archived onRestore={() => onRestore(item)} />
        ) : (
          <CategoryRow category={item} onPress={() => onOpen(item)} />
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
  );
};

const CategoriesScreen = ({ navigation }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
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

  const handleRequestDelete = (category: CategoryModel) => {
    editorRef.current?.dismiss();
    categoryDeletion.open(category);
  };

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
        header={{
          title: 'Categories',
          onBack: () => navigation.goBack(),
          trailing: sortChip,
          accessory: (
            <CategoriesHeaderControls
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              isSearching={isSearching}
              resultNote={resultNote}
              segment={segment}
              onSegmentChange={changeSegment}
              counts={counts}
            />
          ),
          accessoryEstimate: CONTROLS_ESTIMATE,
        }}
      >
        <CategoryList
          list={list}
          segment={segment}
          isManual={isManual}
          isSearching={isSearching}
          isLoading={isLoading}
          hasError={hasError}
          isRefreshing={isRefreshing}
          retry={retry}
          onReorder={handleReorder}
          onRestore={handleRestore}
          onOpen={openEdit}
        />
      </ScreenFrame>

      {segment !== 'archived' && (
        <View style={styles.fabRoot}>
          <TouchableOpacity
            style={styles.fab}
            onPress={openCreate}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`New ${segment === 'income' ? 'income' : 'expense'} category`}
          >
            <Icon name="plus" size={24} color={colors.onAccent} strokeWidth={2.4} />
          </TouchableOpacity>
        </View>
      )}
    </>
  );
};

export default CategoriesScreen;
