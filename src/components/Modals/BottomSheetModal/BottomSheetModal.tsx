import type { ReactNode } from 'react';
import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomSheetBackdropProps, BottomSheetModalProps } from '@gorhom/bottom-sheet';
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { Easing, ReduceMotion } from 'react-native-reanimated';

import { ToastSheetPresence } from '@components/Toast/ToastProvider';
import useBackPress from '@hooks/useBackPress';
import useThemedStyles from '@hooks/useThemedStyles';
import theme from '@shared/theme';

import OwnedBackdrop from './OwnedBackdrop';
import { createSheetPresentation, SheetPresentationContext } from './sheetPresentation';
import createStyles from './style';
import useReturnToRest from './useReturnToRest';

export type Ref = BottomSheetModal;
export const FITTED_SHEET_HANDLE_HEIGHT = 24;

// Every sheet opens and closes the same way; with Reduce Motion on, the system skips the movement.
export const SHEET_ANIMATION = {
  duration: 250,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.System,
};

interface Props {
  children: ReactNode;
  onDismiss?: () => void;
  /**
   * Size the sheet to a content whose root is one BottomSheetView or BottomSheetScrollView holding all of it, up to
   * the screen below the top inset; a longer scroll view scrolls.
   */
  dynamicSizing?: boolean;
  /**
   * Size the sheet to its whole content, measured here, up to the screen: for content with a header and actions
   * around an inner scroll view, which the library's dynamic sizing would size to that scroll view alone.
   */
  fitContent?: boolean;
  /**
   * With a fixed snap point: give the content exactly the sheet's visible height, less the keyboard while one of its
   * BottomSheetTextInputs is focused. Without it the content is as tall as it is, unbounded by the sheet.
   */
  fillContent?: boolean;
  /** Shows the drag handle above the content. Defaults to fitContent. */
  showHandle?: boolean;
  /** Fixed snap point when neither sizing is set. Defaults to '85%'. */
  snapPoint?: string;
  /** The highest the sheet may rise, e.g. with the keyboard up: a fixed snap point plus the keyboard can pass the status bar. */
  topInset?: number;
  /** Called on a backdrop tap instead of the backdrop's own close, for a sheet that decides itself whether it closes. */
  onBackdropPress?: () => void;
  /** The owner answers Android Back itself; otherwise Back does what a backdrop tap does. */
  handlesBackPress?: boolean;
  /** On a sheet already open: 'push' keeps that one in place beneath it. Defaults to the library's 'switch'. */
  stackBehavior?: BottomSheetModalProps['stackBehavior'];
  /** False while the sheet waits on its action: no swipe or backdrop press closes it, only its owner hiding it. */
  isDismissible?: boolean;
  /** Asked when a swipe starts to close the sheet; true keeps it open, e.g. to confirm first. */
  shouldKeepOpen?: () => boolean;
  /** Called once a sheet kept open is back at rest, so what it leads to never opens mid-animation. */
  onKeptOpen?: () => void;
  onHandleTouch?: () => void;
}

const CustomBottomSheetModal = forwardRef<Ref, Props>(function CustomBottomSheetModal(
  {
    children,
    onDismiss,
    dynamicSizing = false,
    fitContent = false,
    fillContent = false,
    showHandle = fitContent,
    snapPoint = '85%',
    topInset,
    onBackdropPress,
    handlesBackPress = false,
    stackBehavior,
    isDismissible = true,
    shouldKeepOpen,
    onKeptOpen,
    onHandleTouch,
  },
  ref,
) {
  const styles = useThemedStyles(createStyles);
  const sheetRef = useRef<BottomSheetModal>(null);
  useImperativeHandle(ref, () => sheetRef.current as BottomSheetModal, []);

  const { height: windowHeight } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const maxHeight = windowHeight - top - theme.spacing.sm;
  // The last measured height, kept so a reopened sheet starts where it was; 1 until the first layout.
  const [contentHeight, setContentHeight] = useState(1);

  const handleContentLayout = useCallback((event: LayoutChangeEvent) => {
    const height = Math.ceil(event.nativeEvent.layout.height);
    if (height > 0) setContentHeight(height);
  }, []);

  const [presentation] = useState(createSheetPresentation);

  const handleKeptOpen = useCallback(() => onKeptOpen?.(), [onKeptOpen]);
  const { animatedIndex, watch: watchReturn, stop: stopWatchingReturn } = useReturnToRest(handleKeptOpen);

  const handleAnimate = useCallback(
    (_fromIndex: number, toIndex: number) => {
      if (toIndex === -1 && shouldKeepOpen?.()) {
        watchReturn();
        sheetRef.current?.snapToIndex(0);
        return;
      }
      presentation.setClosing(toIndex === -1);
    },
    [presentation, shouldKeepOpen, watchReturn],
  );

  const handleDismiss = useCallback(() => {
    stopWatchingReturn();
    presentation.closed();
    onDismiss?.();
  }, [onDismiss, presentation, stopWatchingReturn]);

  const renderHandle = useCallback(
    () => (
      <View style={styles.handle} onTouchStart={onHandleTouch} testID="bottom-sheet-handle">
        <View style={[styles.handleIndicator, !isDismissible && styles.handleIndicatorLocked]} />
      </View>
    ),
    [onHandleTouch, styles, isDismissible],
  );

  const handleBackPress = useCallback(() => {
    if (!isDismissible) return;
    if (onBackdropPress) onBackdropPress();
    else sheetRef.current?.dismiss();
  }, [isDismissible, onBackdropPress]);

  const renderBackdrop = useCallback(
    (backdropProps: BottomSheetBackdropProps) => {
      const props = {
        ...backdropProps,
        style: [backdropProps.style, styles.backdrop],
        opacity: 1,
        appearsOnIndex: 0,
        disappearsOnIndex: -1,
      };
      return isDismissible && onBackdropPress ? (
        <OwnedBackdrop {...props} onPress={onBackdropPress} />
      ) : (
        <BottomSheetBackdrop {...props} pressBehavior={isDismissible ? 'close' : 'none'} />
      );
    },
    [onBackdropPress, isDismissible, styles],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      animationConfigs={SHEET_ANIMATION}
      stackBehavior={stackBehavior}
      animatedIndex={animatedIndex}
      snapPoints={
        dynamicSizing
          ? undefined
          : [fitContent ? Math.min(contentHeight + FITTED_SHEET_HANDLE_HEIGHT, maxHeight) : snapPoint]
      }
      enableDynamicSizing={dynamicSizing}
      maxDynamicContentSize={dynamicSizing ? maxHeight : undefined}
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.background}
      handleComponent={showHandle ? renderHandle : null}
      enablePanDownToClose={isDismissible}
      onDismiss={handleDismiss}
      onAnimate={handleAnimate}
      topInset={topInset}
      keyboardBehavior="interactive"
      // A drag from the content with the keyboard up would leave the sheet under it; any drag puts the keyboard away first.
      enableBlurKeyboardOnGesture
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      {/* Mounted with the sheet's content: from its presentation until its closing animation ends. */}
      <ToastSheetPresence />
      {!handlesBackPress && <SheetBackPress onBack={handleBackPress} />}
      <SheetPresentationContext.Provider value={presentation}>
        {dynamicSizing ? (
          // Dynamic sizing needs the content itself as the measured root; an extra BottomSheetView here would compete with it.
          children
        ) : fitContent ? (
          <View
            style={[styles.fittedContent, { maxHeight: maxHeight - FITTED_SHEET_HANDLE_HEIGHT }]}
            onLayout={handleContentLayout}
          >
            {children}
          </View>
        ) : fillContent ? (
          <View style={styles.filledContent}>{children}</View>
        ) : (
          <BottomSheetView style={styles.contentContainer}>{children}</BottomSheetView>
        )}
      </SheetPresentationContext.Provider>
    </BottomSheetModal>
  );
});

// Mounted with the sheet's content, so it takes Back only while the sheet is up.
function SheetBackPress({ onBack }: { onBack: () => void }) {
  useBackPress(true, onBack);
  return null;
}

export default CustomBottomSheetModal;
