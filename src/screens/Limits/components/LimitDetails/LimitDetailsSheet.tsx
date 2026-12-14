import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { BottomSheetScrollView, BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { LimitModel } from '@api/models';
import {
  BottomSheetModal as BottomModal,
  Button,
  CategoryIconBox,
  EmptyState,
  Icon,
  ProgressBar,
  RefreshBanner,
} from '@components';
import { useBackPress, useSheetPresence, useTheme, useThemedStyles } from '@hooks';
import {
  categoryCountText,
  filterLimitCategories,
  formatCurrencyAmount,
  getLimitStatus,
  getLimitStatusText,
  LIMIT_SEARCH_THRESHOLD,
  limitDisplayName,
  sortLimitCategories,
} from '@shared/utils';
import theme from '@shared/theme';

import createStyles from './style';

export interface LimitInspection {
  // A new one for every opening, so its search starts empty.
  key: number;
  limit: LimitModel;
  monthLabel: string;
}

export interface InspectionRefresh {
  isShown: boolean;
  isRetrying: boolean;
  retry: () => void;
}

interface Props {
  // Null hides it.
  inspection: LimitInspection | null;
  currencyCode?: string;
  refresh: InspectionRefresh;
  onClose: () => void;
  onEdit: () => void;
  // Once it has finished closing; true when it closed itself (a swipe or the backdrop).
  onDismissed: (closedByItself: boolean) => void;
}

// A category or group limit, read-only: its month, every category in it and an explicit way to the editor.
const LimitDetailsSheet = ({ inspection, currencyCode, refresh, onClose, onEdit, onDismissed }: Props) => {
  const { ref, settleDismiss } = useSheetPresence(inspection !== null);
  useBackPress(inspection !== null, onClose);
  // What it showed stays in it while it closes.
  const [last, setLast] = useState(inspection);
  if (inspection && inspection !== last) setLast(inspection);
  const shown = inspection ?? last;
  const { top } = useSafeAreaInsets();

  return (
    // The keyboard raises it only as far as the status bar, so the title and Close stay in view.
    <BottomModal
      ref={ref}
      fitContent
      topInset={top + theme.spacing.sm}
      handlesBackPress
      onDismiss={() => onDismissed(settleDismiss())}
    >
      {shown && (
        <LimitDetails
          key={shown.key}
          inspection={shown}
          currencyCode={currencyCode}
          refresh={refresh}
          onClose={onClose}
          onEdit={onEdit}
        />
      )}
    </BottomModal>
  );
};

interface DetailsProps {
  inspection: LimitInspection;
  currencyCode?: string;
  refresh: InspectionRefresh;
  onClose: () => void;
  onEdit: () => void;
}

const LimitDetails = ({ inspection, currencyCode, refresh, onClose, onEdit }: DetailsProps) => {
  const { colorTheme, scheme } = useTheme();
  const { colors } = colorTheme;
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const { limit, monthLabel } = inspection;
  const amount = Number(limit.amount);
  const status = getLimitStatus(limit.spent, amount);
  const statusText = getLimitStatusText(limit.spent, amount, currencyCode);
  const statusColor =
    status.level === 'over' ? colors.danger : status.level === 'near' ? colors.accentText : colors.text;
  const barColor = status.level === 'over' ? colors.danger : status.level === 'near' ? colors.accent : colors.ok;

  const categories = sortLimitCategories(limit.categories);
  const count = categories.length;
  const isGroup = count > 1;
  const shownCategories = filterLimitCategories(categories, query);
  const isFiltered = query.trim() !== '';
  // A query typed stays with its field even if a refresh leaves too few categories to search.
  const hasSearch = count > LIMIT_SEARCH_THRESHOLD || query !== '';
  const spentText = formatCurrencyAmount(limit.spent, currencyCode);
  const capText = formatCurrencyAmount(amount, currencyCode);

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.title} accessibilityRole="header">
            {limitDisplayName(limit)}
          </Text>

          <Text style={styles.scope}>{`${isGroup ? 'Group' : 'Category'} limit · ${categoryCountText(count)}`}</Text>
        </View>

        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <View style={styles.closeCircle}>
            <Icon name="close" size={13} color={colors.text} strokeWidth={2.2} />
          </View>
        </TouchableOpacity>
      </View>

      <BottomSheetScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {refresh.isShown && <RefreshBanner isRetrying={refresh.isRetrying} onRetry={refresh.retry} />}

        <View
          style={[styles.summary, status.level === 'over' && styles.summaryOver]}
          accessible
          accessibilityLabel={`${spentText} spent of ${capText} in ${monthLabel}. ${statusText}`}
        >
          <View style={styles.summaryTop}>
            <Text style={styles.spent}>
              {spentText}
              <Text style={styles.cap}>{` of ${capText}`}</Text>
            </Text>

            <Text style={styles.month}>{monthLabel}</Text>
          </View>

          <ProgressBar percentage={status.pctClamped} color={barColor} />

          <View style={styles.statusRow}>
            {status.level !== 'ok' && (
              <Icon name={status.level === 'over' ? 'alert' : 'info'} size={14} color={statusColor} strokeWidth={2.1} />
            )}

            <Text style={[styles.statusText, { color: statusColor }]}>{statusText}</Text>
          </View>
        </View>

        {hasSearch && (
          <View style={[styles.search, isFiltered && styles.searchActive]}>
            <Icon name="search" size={16} color={isFiltered ? colors.text : colors.muted} strokeWidth={2} />

            <BottomSheetTextInput
              keyboardAppearance={scheme}
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search categories"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search categories"
              returnKeyType="search"
            />

            {query !== '' && (
              <TouchableOpacity
                style={styles.searchClear}
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Icon name="close" size={14} color={colors.muted} strokeWidth={2.2} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {isFiltered && shownCategories.length === 0 ? (
          <EmptyState
            variant="solid"
            icon="search"
            title={`No category matches “${query.trim()}”`}
            description={`This limit still has ${categoryCountText(count)}. Try another name.`}
            actionLabel="Clear search"
            actionVariant="tertiary"
            onActionPress={() => setQuery('')}
          />
        ) : (
          <View style={styles.list}>
            <View style={styles.listHeader}>
              <Text style={styles.listLabel}>{isGroup ? 'Categories in this limit' : 'Category'}</Text>

              <View style={styles.pill}>
                <Text style={styles.pillText}>
                  {isFiltered ? `${shownCategories.length} of ${count}` : String(count)}
                </Text>
              </View>
            </View>

            <View style={styles.rows}>
              {shownCategories.map((category, index) => (
                <View key={category.id} style={[styles.row, index > 0 && styles.rowDivided]}>
                  <CategoryIconBox icon={category.icon} color={category.color} size={32} />

                  <Text style={styles.rowName}>{category.name}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </BottomSheetScrollView>

      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) }]}>
        <Button
          title="Edit limit"
          variant="secondary"
          icon={<Icon name="edit" size={16} color={colors.onSecondary} strokeWidth={1.9} />}
          onPress={onEdit}
        />
      </View>
    </View>
  );
};

export default LimitDetailsSheet;
