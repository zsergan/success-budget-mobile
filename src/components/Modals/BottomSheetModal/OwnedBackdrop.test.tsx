import { render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import OwnedBackdrop from './OwnedBackdrop';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const mockLibraryBackdrop = jest.fn((_props: object) => null);
jest.mock('@gorhom/bottom-sheet', () => ({
  BottomSheetBackdrop: (props: object) => mockLibraryBackdrop(props),
}));

const renderBackdrop = (onPress: () => void) =>
  render(
    <OwnedBackdrop
      animatedIndex={{ value: 0 } as never}
      animatedPosition={{ value: 0 } as never}
      opacity={1}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      onPress={onPress}
    />,
  );

describe('OwnedBackdrop', () => {
  beforeEach(() => mockLibraryBackdrop.mockClear());

  it("tells the owner of a tap and leaves the library's backdrop to draw only", () => {
    const onPress = jest.fn();
    renderBackdrop(onPress);

    fireGestureHandler(getByGestureTestId('bottom-sheet-backdrop-tap'), [
      { state: State.BEGAN },
      { state: State.ACTIVE },
      { state: State.END },
    ]);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockLibraryBackdrop).toHaveBeenLastCalledWith(
      expect.objectContaining({ pressBehavior: 'none', opacity: 1, appearsOnIndex: 0, disappearsOnIndex: -1 }),
    );
    expect(mockLibraryBackdrop.mock.lastCall?.[0]).not.toHaveProperty('onPress');
    expect(screen.getByTestId('bottom-sheet-owned-backdrop')).toBeTruthy();
  });

  it('ignores a touch that never became a tap', () => {
    const onPress = jest.fn();
    renderBackdrop(onPress);

    fireGestureHandler(getByGestureTestId('bottom-sheet-backdrop-tap'), [
      { state: State.BEGAN },
      { state: State.FAILED },
    ]);

    expect(onPress).not.toHaveBeenCalled();
  });
});
