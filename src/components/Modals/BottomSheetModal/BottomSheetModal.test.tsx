import type { ComponentProps, ReactElement } from 'react';
import { BackHandler, Dimensions, StyleSheet, Text } from 'react-native';
import { Easing, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import BottomModal, { FITTED_SHEET_HANDLE_HEIGHT, SHEET_ANIMATION } from './BottomSheetModal';
import OwnedBackdrop from './OwnedBackdrop';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

interface BackdropProps {
  pressBehavior: string;
  onPress?: () => void;
}

const mockSheet: {
  snapPoints?: (number | string)[];
  enableDynamicSizing?: boolean;
  maxDynamicContentSize?: number;
  animationConfigs?: object;
  handleComponent?: (() => ReactElement) | null;
  enableContentPanningGesture?: boolean;
  keyboardBlurBehavior?: string;
  stackBehavior?: string;
  enablePanDownToClose?: boolean;
  onAnimate?: (fromIndex: number, toIndex: number) => void;
  onDismiss?: () => void;
  backdrop?: () => ReactElement<BackdropProps>;
  snapToIndex: jest.Mock;
  dismiss: jest.Mock;
} = { snapToIndex: jest.fn(), dismiss: jest.fn() };

// The sheet's way back into place runs on the UI thread; here a test says when it got there.
const mockReturn: { finish?: () => void } = {};
jest.mock('./useReturnToRest', () => (onRest: () => void) => ({
  animatedIndex: undefined,
  watch: () => {
    mockReturn.finish = onRest;
  },
  stop: () => {
    mockReturn.finish = undefined;
  },
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');

  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    props: Omit<typeof mockSheet, 'backdrop' | 'snapToIndex'> & {
      children: unknown;
      backdropComponent: (backdropProps: object) => ReactElement<BackdropProps>;
    },
    ref: unknown,
  ) {
    React.useImperativeHandle(ref, () => ({ snapToIndex: mockSheet.snapToIndex, dismiss: mockSheet.dismiss }));
    mockSheet.snapPoints = props.snapPoints;
    mockSheet.enableDynamicSizing = props.enableDynamicSizing;
    mockSheet.maxDynamicContentSize = props.maxDynamicContentSize;
    mockSheet.animationConfigs = props.animationConfigs;
    mockSheet.handleComponent = props.handleComponent;
    mockSheet.enableContentPanningGesture = props.enableContentPanningGesture;
    mockSheet.keyboardBlurBehavior = props.keyboardBlurBehavior;
    mockSheet.stackBehavior = props.stackBehavior;
    mockSheet.enablePanDownToClose = props.enablePanDownToClose;
    mockSheet.onAnimate = props.onAnimate;
    mockSheet.onDismiss = props.onDismiss;
    mockSheet.backdrop = () => props.backdropComponent({});
    return props.children;
  });

  return { BottomSheetModal, BottomSheetBackdrop: () => null, BottomSheetView: View };
});

const WINDOW_HEIGHT = Dimensions.get('window').height;
const TOP_INSET = 50;

const renderSheet = (content: string) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: WINDOW_HEIGHT },
        insets: { top: TOP_INSET, right: 0, bottom: 0, left: 0 },
      }}
    >
      <BottomModal fitContent>
        <Text>{content}</Text>
      </BottomModal>
    </SafeAreaProvider>,
  );

const layOut = (height: number) =>
  fireEvent(screen.getByText(/content/).parent!.parent!, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height } },
  });

describe('BottomModal fitted to its content', () => {
  it('snaps to the height of the whole content, measured outside the library', () => {
    renderSheet('content');
    expect(mockSheet.enableDynamicSizing).toBe(false);
    // The content drags the sheet too; its BottomSheetScrollViews scroll first.
    expect(mockSheet.enableContentPanningGesture).not.toBe(false);
    expect(mockSheet.keyboardBlurBehavior).toBe('restore');

    layOut(420.4);

    expect(mockSheet.snapPoints).toEqual([421 + FITTED_SHEET_HANDLE_HEIGHT]);
  });

  it('follows the content when it changes, up to the screen below the top inset', () => {
    renderSheet('content');
    layOut(300);
    expect(mockSheet.snapPoints).toEqual([300 + FITTED_SHEET_HANDLE_HEIGHT]);

    layOut(5000);

    expect(mockSheet.snapPoints).toEqual([WINDOW_HEIGHT - TOP_INSET - 8]);
  });

  it("measures the content apart from the sheet's height, so the measurement never feeds back into itself", () => {
    renderSheet('content');

    expect(StyleSheet.flatten(screen.getByText(/content/).parent!.parent!.props.style)).toMatchObject({
      position: 'absolute',
      top: 0,
      maxHeight: WINDOW_HEIGHT - TOP_INSET - 8 - FITTED_SHEET_HANDLE_HEIGHT,
    });
  });
});

describe('BottomModal motion', () => {
  it('opens and closes every sheet with one timing, eased out, that Reduce Motion turns off', () => {
    renderSheet('content');

    expect(mockSheet.animationConfigs).toBe(SHEET_ANIMATION);
    expect(SHEET_ANIMATION).toEqual({
      duration: 250,
      easing: expect.any(Function),
      reduceMotion: ReduceMotion.System,
    });
    expect(SHEET_ANIMATION.easing(0.5)).toBeCloseTo(Easing.out(Easing.cubic)(0.5));
    expect(SHEET_ANIMATION).not.toHaveProperty('damping');
  });
});

describe('BottomModal sized by the library', () => {
  const renderDynamic = (props: Partial<ComponentProps<typeof BottomModal>> = {}) =>
    render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 400, height: WINDOW_HEIGHT },
          insets: { top: TOP_INSET, right: 0, bottom: 34, left: 0 },
        }}
      >
        <BottomModal dynamicSizing {...props}>
          <Text>content</Text>
        </BottomModal>
      </SafeAreaProvider>,
    );

  it('fits the content up to the screen below the top inset, the handle included, with no snap point of its own', () => {
    renderDynamic();

    expect(mockSheet.enableDynamicSizing).toBe(true);
    expect(mockSheet.snapPoints).toBeUndefined();
    expect(mockSheet.maxDynamicContentSize).toBe(WINDOW_HEIGHT - TOP_INSET - 8);
    expect(mockSheet.enableContentPanningGesture).not.toBe(false);
  });

  it('shows the handle only when asked', () => {
    renderDynamic();
    expect(mockSheet.handleComponent).toBeNull();

    renderDynamic({ showHandle: true });
    render(mockSheet.handleComponent!());

    expect(screen.getByTestId('bottom-sheet-handle')).toBeTruthy();
  });

  it('keeps a sheet fitted outside the library unbounded by it, with its handle', () => {
    renderSheet('content');

    expect(mockSheet.maxDynamicContentSize).toBeUndefined();
    expect(mockSheet.handleComponent).toEqual(expect.any(Function));
  });
});

const renderPlain = (props: Partial<ComponentProps<typeof BottomModal>> = {}) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <BottomModal {...props}>
        <Text>content</Text>
      </BottomModal>
    </SafeAreaProvider>,
  );

describe('BottomModal presentation', () => {
  beforeEach(() => {
    mockSheet.snapToIndex.mockClear();
    mockSheet.dismiss.mockClear();
    mockReturn.finish = undefined;
  });

  it("keeps the library's stacking and closing unless told otherwise", () => {
    renderPlain();

    expect(mockSheet.stackBehavior).toBeUndefined();
    expect(mockSheet.enablePanDownToClose).toBe(true);
    expect(mockSheet.backdrop?.().props.pressBehavior).toBe('close');
  });

  it('stacks above an open sheet when asked to push', () => {
    renderPlain({ stackBehavior: 'push' });

    expect(mockSheet.stackBehavior).toBe('push');
  });

  it('lets no swipe or backdrop press close a sheet that is not dismissible', () => {
    const onBackdropPress = jest.fn();
    renderPlain({ isDismissible: false, onBackdropPress });

    expect(mockSheet.enablePanDownToClose).toBe(false);
    const backdrop = mockSheet.backdrop?.();
    expect(backdrop?.type).not.toBe(OwnedBackdrop);
    expect(backdrop?.props.pressBehavior).toBe('none');
    expect(backdrop?.props).not.toHaveProperty('onPress');
  });

  it("hands a backdrop tap to the sheet's owner, which decides whether it closes", () => {
    const onBackdropPress = jest.fn();
    renderPlain({ onBackdropPress });

    const backdrop = mockSheet.backdrop?.();
    expect(backdrop?.type).toBe(OwnedBackdrop);
    expect(backdrop?.props).toMatchObject({ opacity: 1, appearsOnIndex: 0, disappearsOnIndex: -1 });
    expect(backdrop?.props).not.toHaveProperty('pressBehavior');

    backdrop?.props.onPress?.();
    expect(onBackdropPress).toHaveBeenCalledTimes(1);
  });

  it('reports a sheet kept open only once it is back in place', () => {
    const onKeptOpen = jest.fn();
    renderPlain({ shouldKeepOpen: () => true, onKeptOpen });

    act(() => mockSheet.onAnimate?.(0, -1));

    expect(mockSheet.snapToIndex).toHaveBeenCalledWith(0);
    expect(onKeptOpen).not.toHaveBeenCalled();

    act(() => mockReturn.finish?.());

    expect(onKeptOpen).toHaveBeenCalledTimes(1);
  });

  it('lets a swipe close a sheet nothing keeps open, and stops waiting once it is gone', () => {
    let keepOpen = false;
    const onKeptOpen = jest.fn();
    renderPlain({ shouldKeepOpen: () => keepOpen, onKeptOpen });

    act(() => mockSheet.onAnimate?.(0, -1));
    expect(mockSheet.snapToIndex).not.toHaveBeenCalled();

    keepOpen = true;
    act(() => mockSheet.onAnimate?.(0, -1));
    act(() => mockSheet.onDismiss?.());

    expect(mockReturn.finish).toBeUndefined();
    expect(onKeptOpen).not.toHaveBeenCalled();
  });
});

describe('BottomModal and Android Back', () => {
  let backHandlers: ((event: never) => boolean | null | undefined)[] = [];
  const pressBack = () => act(() => void [...backHandlers].reverse().some((handler) => handler({} as never)));

  beforeEach(() => {
    backHandlers = [];
    mockSheet.dismiss.mockClear();
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      backHandlers.push(handler);
      return { remove: () => void backHandlers.splice(backHandlers.indexOf(handler), 1) };
    });
  });
  afterEach(() => jest.restoreAllMocks());

  const renderBack = (props: Partial<ComponentProps<typeof BottomModal>> = {}) =>
    render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 400, height: WINDOW_HEIGHT },
          insets: { top: TOP_INSET, right: 0, bottom: 0, left: 0 },
        }}
      >
        <BottomModal {...props}>
          <Text>content</Text>
        </BottomModal>
      </SafeAreaProvider>,
    );

  it('closes a sheet as a swipe would while it is up', () => {
    const view = renderBack();

    pressBack();
    expect(mockSheet.dismiss).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(backHandlers).toEqual([]);
  });

  it("hands Back to the owner's backdrop handler, and to nobody while the sheet is locked", () => {
    const onBackdropPress = jest.fn();
    const view = renderBack({ onBackdropPress });

    pressBack();
    expect(onBackdropPress).toHaveBeenCalledTimes(1);

    view.rerender(
      <SafeAreaProvider>
        <BottomModal onBackdropPress={onBackdropPress} isDismissible={false}>
          <Text>content</Text>
        </BottomModal>
      </SafeAreaProvider>,
    );
    pressBack();
    expect(onBackdropPress).toHaveBeenCalledTimes(1);
    expect(mockSheet.dismiss).not.toHaveBeenCalled();
  });

  it('leaves Back alone for an owner that answers it itself', () => {
    renderBack({ handlesBackPress: true });

    expect(backHandlers).toEqual([]);
  });
});
