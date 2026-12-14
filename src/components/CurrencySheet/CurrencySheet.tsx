import { useMemo, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheetFlatList, BottomSheetTextInput } from '@gorhom/bottom-sheet';

import type { Currency } from '@api/dto';
import Button from '@components/Buttons/Button/Button';
import Icon from '@components/Icon/Icon';
import BottomModal from '@components/Modals/BottomSheetModal/BottomSheetModal';
import useBackPress from '@hooks/useBackPress';
import useSheetPresence from '@hooks/useSheetPresence';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import { useAppSelector } from '@redux/hooks';
import { selectAccountSpaceCurrencyCodes } from '@redux/state/space/selectors';
import {
  browseCurrencies,
  currencySymbol,
  deviceCurrencyCode,
  searchCurrencies,
  suggestCurrencies,
} from '@shared/utils/currency';

import createStyles from './style';

type Position = 'only' | 'first' | 'middle' | 'last';

type Entry =
  | { kind: 'label'; key: string; text: string }
  | { kind: 'currency'; key: string; currency: Currency; position: Position }
  | { kind: 'browse'; key: string };

interface Props {
  isVisible: boolean;
  currencies: Currency[];
  selectedId?: number;
  // `Current` for a space's own currency, `Selected` for a form's value.
  selectedMark?: 'Current' | 'Selected';
  title?: string;
  description?: string;
  // The first load of the list, or its failure; a list already loaded stays through a refetch.
  isLoading?: boolean;
  hasError?: boolean;
  onRetry?: () => void;
  onSelect: (currency: Currency) => void;
  // A swipe, the backdrop or Android Back; not called after a pick.
  onClose: () => void;
}

const positionOf = (index: number, count: number): Position =>
  count === 1 ? 'only' : index === 0 ? 'first' : index === count - 1 ? 'last' : 'middle';

const group = (label: string, currencies: Currency[]): Entry[] =>
  currencies.length === 0
    ? []
    : [
        { kind: 'label', key: `label-${label}`, text: label },
        ...currencies.map((currency, index) => ({
          kind: 'currency' as const,
          key: `${label}-${currency.id}`,
          currency,
          position: positionOf(index, currencies.length),
        })),
      ];

// One sheet for every currency choice: the selection, up to five suggestions and Browse all, the whole catalogue A to
// Z, or a search of it. Typing never picks anything, and the keyboard opens only when search is tapped.
const CurrencySheet = ({
  isVisible,
  currencies,
  selectedId,
  selectedMark = 'Selected',
  title = 'Currency',
  description,
  isLoading = false,
  hasError = false,
  onRetry,
  onSelect,
  onClose,
}: Props) => {
  const { scheme, colorTheme } = useTheme();
  const { colors } = colorTheme;
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { ref, settleDismiss } = useSheetPresence(isVisible);
  const [query, setQuery] = useState('');
  const [isBrowsing, setBrowsing] = useState(false);
  const spaceCodes = useAppSelector(selectAccountSpaceCurrencyCodes);

  const selected = currencies.find((currency) => currency.id === selectedId);
  const isSearching = query.trim().length > 0;

  const entries = useMemo((): Entry[] => {
    if (isSearching) {
      const matches = searchCurrencies(currencies, query);
      return group(`${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`, matches);
    }
    if (isBrowsing) return browseCurrencies(currencies).flatMap(({ letter, currencies: list }) => group(letter, list));

    const suggested = suggestCurrencies(currencies, {
      spaceCodes,
      regionCode: deviceCurrencyCode(),
      excludeCode: selected?.code,
    });

    return [
      ...(selected ? group(selectedMark, [selected]) : []),
      ...group('Suggested', suggested),
      ...(currencies.length > 0 ? [{ kind: 'browse' as const, key: 'browse' }] : []),
    ];
  }, [currencies, query, isSearching, isBrowsing, spaceCodes, selected, selectedMark]);

  useBackPress(isVisible, () => (isBrowsing && !isSearching ? setBrowsing(false) : onClose()));

  const handleDismiss = () => {
    setQuery('');
    setBrowsing(false);
    if (settleDismiss()) onClose();
  };

  const renderMessage = () => {
    if (isLoading) {
      return (
        <View style={styles.message}>
          <ActivityIndicator size="small" color={colors.muted} />
          <Text style={styles.messageTitle}>Loading currencies…</Text>
        </View>
      );
    }

    if (hasError) {
      return (
        <View style={styles.message} accessibilityRole="alert">
          <Icon name="offline" size={22} color={colors.muted} strokeWidth={2} />
          <Text style={styles.messageTitle}>Couldn’t load currencies</Text>
          <Text style={styles.messageText}>Check your connection and try again.</Text>
          {onRetry && <Button title="Retry" variant="outline" onPress={onRetry} style={styles.messageButton} />}
        </View>
      );
    }

    if (isSearching) {
      return (
        <View style={styles.message}>
          <Icon name="alert" size={22} color={colors.muted} strokeWidth={2} />
          <Text style={styles.messageTitle}>No currency matches “{query.trim()}”</Text>
          <Text style={styles.messageText}>Try a currency name, a code like EUR or a symbol like €.</Text>
          <Button title="Clear search" variant="outline" onPress={() => setQuery('')} style={styles.messageButton} />
        </View>
      );
    }

    return null;
  };

  const renderEntry = ({ item }: { item: Entry }) => {
    if (item.kind === 'label') {
      return (
        <Text style={styles.groupLabel} accessibilityRole="header">
          {item.text}
        </Text>
      );
    }

    if (item.kind === 'browse') {
      return (
        <TouchableOpacity
          style={[styles.row, styles.browseRow]}
          onPress={() => setBrowsing(true)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <View style={styles.symbolBox}>
            <Icon name="list" size={18} color={colors.text} strokeWidth={2} />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.code}>Browse all currencies</Text>
            <Text style={styles.name}>Every supported currency, A to Z</Text>
          </View>
          <Icon name="chevron-right" size={18} color={colors.muted} strokeWidth={2} />
        </TouchableOpacity>
      );
    }

    const { currency, position } = item;
    const isSelected = currency.id === selectedId;

    return (
      <TouchableOpacity
        style={[styles.row, styles.cardRow, styles[position]]}
        onPress={() => onSelect(currency)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${currency.name} (${currency.code})${isSelected ? `, ${selectedMark.toLowerCase()}` : ''}`}
        accessibilityState={{ selected: isSelected }}
      >
        <View style={[styles.symbolBox, isSelected && styles.symbolBoxSelected]}>
          <Text style={[styles.symbol, isSelected && styles.symbolSelected]} numberOfLines={1} adjustsFontSizeToFit>
            {currencySymbol(currency.code)}
          </Text>
        </View>

        <View style={styles.rowText}>
          <Text style={styles.code}>{currency.code}</Text>
          <Text style={styles.name}>{currency.name}</Text>
        </View>

        {isSelected && (
          <>
            <Text style={styles.mark}>{selectedMark}</Text>
            <Icon name="check" size={16} color={colors.accent} strokeWidth={2.6} />
          </>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <BottomModal
      ref={ref}
      snapPoint="85%"
      fillContent
      topInset={insets.top}
      showHandle
      handlesBackPress
      onDismiss={handleDismiss}
    >
      <View style={styles.root}>
        <View style={styles.header}>
          {isBrowsing && !isSearching && (
            <TouchableOpacity
              style={styles.back}
              onPress={() => setBrowsing(false)}
              accessibilityRole="button"
              accessibilityLabel="Back to Suggested"
              hitSlop={8}
            >
              <Icon name="back" size={16} color={colors.text} strokeWidth={2.2} />
              <Text style={styles.backText}>Suggested</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.title} accessibilityRole="header">
            {isBrowsing && !isSearching ? 'All currencies' : title}
          </Text>
          {description && !isBrowsing && <Text style={styles.description}>{description}</Text>}
        </View>

        {!hasError && (
          <View style={styles.searchBlock}>
            <View style={[styles.search, isSearching && styles.searchActive]}>
              <Icon name="search" size={17} color={colors.muted} strokeWidth={1.8} />
              <BottomSheetTextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Search all currencies"
                placeholderTextColor={colors.muted}
                keyboardAppearance={scheme}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel="Search all currencies"
              />
              {isSearching && (
                <TouchableOpacity
                  onPress={() => setQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  hitSlop={10}
                >
                  <Icon name="close" size={14} color={colors.muted} strokeWidth={2.2} />
                </TouchableOpacity>
              )}
            </View>
            {!isSearching && !isBrowsing && (
              <Text style={styles.hint}>Find any supported currency by name, code or symbol.</Text>
            )}
          </View>
        )}

        <BottomSheetFlatList
          data={isLoading || hasError ? [] : entries}
          keyExtractor={(entry) => entry.key}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + styles.list.paddingBottom }]}
          ListEmptyComponent={renderMessage()}
          renderItem={renderEntry}
        />
      </View>
    </BottomModal>
  );
};

export default CurrencySheet;
