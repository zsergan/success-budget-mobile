import { useRef, useState } from 'react';
import { Keyboard, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';

import { FilterChip, Icon } from '@components';
import { useTheme, useThemedStyles } from '@hooks';
import type { SortMode } from '../../hooks/useCategoryList';

import createStyles from './style';

const OPTIONS: { mode: SortMode; label: string; description: string }[] = [
  { mode: 'most-used', label: 'Most used', description: 'By number of transactions, highest first' },
  { mode: 'manual', label: 'Manual order', description: 'Your saved order · drag to reorder' },
];

interface Anchor {
  top: number;
  right: number;
}

interface Props {
  value: SortMode;
  onChange: (mode: SortMode) => void;
}

// Sort by (Foundation → 3 · Menu): the chip names the current order and opens a card under it with both orders, the
// current one checked. Choosing closes it; a tap outside closes it unchanged.
const SortMenu = ({ value, onChange }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const triggerRef = useRef<View>(null);
  const [isOpen, setOpen] = useState(false);
  // Where the trigger is on screen, measured as the menu opens; the card waits for it.
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const current = OPTIONS.find(({ mode }) => mode === value) ?? OPTIONS[0];

  const open = () => {
    Keyboard.dismiss();
    setAnchor(null);
    setOpen(true);
    triggerRef.current?.measureInWindow((x, y, triggerWidth, height) =>
      setAnchor({ top: y + height, right: Math.max(0, width - x - triggerWidth) }),
    );
  };

  const close = () => setOpen(false);

  const choose = (mode: SortMode) => {
    close();
    onChange(mode);
  };

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <FilterChip
          label={current.label}
          leading={
            <View style={styles.leading}>
              <Icon name={value === 'manual' ? 'reorder' : 'filter'} size={13} color={colors.text} strokeWidth={2} />
            </View>
          }
          isActive={false}
          isOpen={isOpen}
          onPress={open}
          accessibilityLabel={`Sort by: ${current.label}`}
          isOnGlass
          isFixedSize
        />
      </View>

      <Modal visible={isOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
        <Pressable
          testID="sort-menu-backdrop"
          style={styles.backdrop}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close Sort by"
        />

        {isOpen && (
          <View
            testID="sort-menu"
            style={[styles.card, anchor ?? styles.cardUnmeasured]}
            accessibilityRole="menu"
            accessibilityLabel="Sort by"
            accessibilityViewIsModal
            onAccessibilityEscape={close}
          >
            <Text style={styles.title}>Sort by</Text>

            {OPTIONS.map(({ mode, label, description }) => {
              const isCurrent = mode === value;

              return (
                <Pressable
                  key={mode}
                  style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                  onPress={() => choose(mode)}
                  accessibilityRole="menuitem"
                  accessibilityState={{ checked: isCurrent }}
                  accessibilityLabel={label}
                  accessibilityHint={description}
                >
                  <View style={styles.optionText}>
                    <Text style={styles.optionLabel}>{label}</Text>
                    <Text style={styles.optionDescription}>{description}</Text>
                  </View>

                  {isCurrent && <Icon name="check" size={17} color={colors.text} strokeWidth={2.6} />}
                </Pressable>
              );
            })}
          </View>
        )}
      </Modal>
    </>
  );
};

export default SortMenu;
