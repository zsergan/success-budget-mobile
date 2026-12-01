import { useState } from 'react';
import { BackHandler, Text } from 'react-native';
import { Provider } from 'react-redux';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import {
  finishDismissals,
  holdDismissals,
  pressSheetBackdrop,
  resetSheets,
  swipeDownSheet,
  withSheetHost,
} from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import CurrencySheet from './CurrencySheet';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);
jest.mock('@api/instance', () => ({ ApiClient: () => ({}), createHttpClient: () => ({ request: jest.fn() }) }));
jest.mock('expo-secure-store');

const CURRENCIES = [
  { id: 7, code: 'USD', name: 'US dollar' },
  { id: 9, code: 'EUR', name: 'Euro' },
];

const onSelect = jest.fn();
const onClose = jest.fn();
const backHandlers: (() => boolean | null | undefined)[] = [];

// As the app: the handler registered last answers first, and an unanswered Back leaves the screen.
const pressBack = () => {
  let isHandled: boolean | null | undefined = false;
  act(() => {
    isHandled = backHandlers.at(-1)?.();
  });
  return !!isHandled;
};

const Owner = () => {
  const [isVisible, setVisible] = useState(false);

  return (
    <>
      <Text onPress={() => setVisible(true)}>Open</Text>
      <CurrencySheet
        isVisible={isVisible}
        currencies={CURRENCIES}
        selectedId={7}
        onSelect={(currency) => {
          onSelect(currency);
          setVisible(false);
        }}
        onClose={() => {
          onClose();
          setVisible(false);
        }}
      />
    </>
  );
};

const renderSheet = () => render(<Provider store={createAppStore()}>{withSheetHost(withToasts(<Owner />))}</Provider>);
const show = () => fireEvent.press(screen.getByText('Open'));
const euro = () => screen.queryByRole('button', { name: 'Euro, EUR' });

beforeEach(() => {
  jest.clearAllMocks();
  resetSheets();
  backHandlers.splice(0);
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    backHandlers.push(handler as never);
    return { remove: () => void backHandlers.splice(backHandlers.indexOf(handler as never), 1) };
  });
});

afterEach(() => jest.restoreAllMocks());

it('closes on Back once, without a pick, and leaves the next Back to the screen', () => {
  renderSheet();
  expect(pressBack()).toBe(false);

  show();
  expect(euro()).toBeTruthy();

  expect(pressBack()).toBe(true);
  expect(euro()).toBeNull();
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onSelect).not.toHaveBeenCalled();

  expect(pressBack()).toBe(false);
  expect(backHandlers).toEqual([]);
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('reports one close when Back is pressed again while the sheet is still animating away', () => {
  renderSheet();
  show();
  holdDismissals();

  pressBack();
  pressBack();
  finishDismissals();

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(euro()).toBeNull();
});

it('lets go of Back when it is unmounted while open', () => {
  const { unmount } = renderSheet();
  show();
  expect(backHandlers).toHaveLength(1);

  unmount();

  expect(backHandlers).toEqual([]);
});

it('opens again after Back, with the search cleared', () => {
  renderSheet();
  show();
  fireEvent.changeText(screen.getByLabelText('Search currencies'), 'dollar');
  expect(euro()).toBeNull();

  pressBack();
  show();

  expect(screen.getByLabelText('Search currencies').props.value).toBe('');
  expect(euro()).toBeTruthy();

  expect(pressBack()).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('reports a pick alone, with no close after it', () => {
  renderSheet();
  show();

  fireEvent.press(euro()!);

  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect).toHaveBeenCalledWith(CURRENCIES[1]);
  expect(onClose).not.toHaveBeenCalled();
  expect(euro()).toBeNull();
  expect(backHandlers).toEqual([]);
});

it.each([
  ['a swipe', swipeDownSheet],
  ['the backdrop', pressSheetBackdrop],
])('closes once on %s, letting go of Back', (_name, close) => {
  renderSheet();
  show();

  close();

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onSelect).not.toHaveBeenCalled();
  expect(euro()).toBeNull();
  expect(backHandlers).toEqual([]);
});
