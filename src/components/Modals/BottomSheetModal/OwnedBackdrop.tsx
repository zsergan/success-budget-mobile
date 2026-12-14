import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { BottomSheetBackdrop } from '@gorhom/bottom-sheet';

type Props = Omit<BottomSheetBackdropProps, 'pressBehavior' | 'onPress'> & {
  opacity: number;
  appearsOnIndex: number;
  disappearsOnIndex: number;
  onPress: () => void;
};

// A backdrop whose tap only tells the owner, which then closes the sheet or not. The library's own attaches no tap
// unless it also moves the sheet itself, and a host view must hold the tap: its backdrop takes no ref.
export default function OwnedBackdrop({ onPress, ...backdropProps }: Props) {
  const tap = useMemo(
    () =>
      Gesture.Tap()
        .runOnJS(true)
        .withTestId('bottom-sheet-backdrop-tap')
        .onEnd((_event, success) => {
          if (success) onPress();
        }),
    [onPress],
  );

  return (
    <GestureDetector gesture={tap}>
      <View style={StyleSheet.absoluteFill} testID="bottom-sheet-owned-backdrop">
        <BottomSheetBackdrop {...backdropProps} pressBehavior="none" />
      </View>
    </GestureDetector>
  );
}
