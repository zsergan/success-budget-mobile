import { useState } from 'react';
import { BackHandler, FlatList, StyleSheet, Text, View } from 'react-native';
import { Provider } from 'react-redux';
import type { ReactTestInstance } from 'react-test-renderer';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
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
import type { Currency, Space } from '@api/dto';
import { createAppStore } from '@redux/Store';
import { spaceApi } from '@redux/state/space/api';
import { SpaceType } from '@shared/enums';
import CurrencySheet from './CurrencySheet';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
// Its own BottomSheetView, so a test can tell content the library lays out apart from the sheet's height.
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock,
  BottomSheetView: jest.fn(({ children }) => children),
}));
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);
jest.mock('@api/instance', () => ({ ApiClient: () => ({}), createHttpClient: () => ({ request: jest.fn() }) }));
jest.mock('expo-secure-store');
let mockRegion: string | null = 'USD';
jest.mock('expo-localization', () => ({ getLocales: () => [{ currencyCode: mockRegion }] }));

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
const euro = () => screen.queryByRole('button', { name: 'Euro (EUR)' });

beforeEach(() => {
  jest.clearAllMocks();
  mockRegion = 'USD';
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
  fireEvent.changeText(screen.getByLabelText('Search all currencies'), 'dollar');
  expect(euro()).toBeNull();

  pressBack();
  show();

  expect(screen.getByLabelText('Search all currencies').props.value).toBe('');
  expect(euro()).toBeTruthy();

  expect(pressBack()).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('bounds the list by the sheet, so a long list scrolls inside it', () => {
  renderSheet();
  show();

  const between: ReactTestInstance[] = [];
  for (
    let node = screen.UNSAFE_getByType(FlatList).parent;
    node && node.type !== BottomSheetModal;
    node = node.parent
  ) {
    between.push(node);
  }

  expect(between.some((node) => node.type === BottomSheetView)).toBe(false);
  const views = between.filter((node) => node.type === View);
  expect(views.length).toBeGreaterThan(0);
  views.forEach((view) => expect(StyleSheet.flatten(view.props.style)).toMatchObject({ flex: 1 }));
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

describe('what it offers', () => {
  const CATALOGUE: Currency[] = [
    { id: 1, code: 'USD', name: 'US dollar' },
    { id: 2, code: 'EUR', name: 'Euro' },
    { id: 3, code: 'GBP', name: 'Pound sterling' },
    { id: 4, code: 'CAD', name: 'Canadian dollar' },
    { id: 5, code: 'CHF', name: 'Swiss franc' },
    { id: 6, code: 'AUD', name: 'Australian dollar' },
    { id: 7, code: 'XOF', name: 'West African CFA franc' },
  ];
  const spaceIn = (id: number, currency: Currency): Space => ({
    id,
    name: `Space ${id}`,
    type: SpaceType.GROUP,
    currency,
    role: 'owner',
    member_count: 1,
    created_at: '2026-01-01T00:00:00.000Z',
  });

  const openWith = ({
    selectedId,
    mark,
    spaces = [],
    onRetry,
  }: { selectedId?: number; mark?: 'Current' | 'Selected'; spaces?: Space[]; onRetry?: () => void } = {}) => {
    const store = createAppStore();
    if (spaces.length > 0) {
      store.dispatch(spaceApi.util.upsertQueryEntries([{ endpointName: 'getSpaces', arg: undefined, value: spaces }]));
    }
    render(
      <Provider store={store}>
        {withSheetHost(
          withToasts(
            <CurrencySheet
              isVisible
              currencies={onRetry ? [] : CATALOGUE}
              selectedId={selectedId}
              selectedMark={mark}
              title="Space currency"
              hasError={onRetry !== undefined}
              onRetry={onRetry ?? jest.fn()}
              onSelect={onSelect}
              onClose={onClose}
            />,
          ),
        )}
      </Provider>,
    );
  };
  const rowCodes = () =>
    screen
      .queryAllByRole('button')
      .map((row) => /\(([A-Z]{3})\)/.exec(row.props.accessibilityLabel ?? '')?.[1])
      .filter(Boolean);
  const search = (text: string) => fireEvent.changeText(screen.getByLabelText('Search all currencies'), text);

  it('starts with the current currency apart, then the account’s currencies by use, the region’s and the fallbacks', () => {
    mockRegion = 'CAD';
    openWith({
      selectedId: 1,
      mark: 'Current',
      spaces: [spaceIn(1, CATALOGUE[0]), spaceIn(2, CATALOGUE[4]), spaceIn(3, CATALOGUE[4]), spaceIn(4, CATALOGUE[1])],
    });

    expect(screen.getAllByText('Current')).toHaveLength(2);
    expect(screen.getByText('Suggested')).toBeTruthy();
    expect(rowCodes()).toEqual(['USD', 'CHF', 'EUR', 'CAD', 'GBP']);
    expect(screen.getByRole('button', { name: 'US dollar (USD), current' }).props.accessibilityState).toEqual({
      selected: true,
    });
    expect(screen.getByRole('button', { name: /Browse all currencies/ })).toBeTruthy();
  });

  it('suggests the region’s currency and the fallbacks when there are no spaces, as at sign-up', () => {
    mockRegion = 'XYZ';
    openWith();

    expect(screen.queryByText('Selected')).toBeNull();
    expect(rowCodes()).toEqual(['USD', 'EUR', 'GBP']);
  });

  it('browses the whole catalogue A to Z in the same sheet, and goes back to Suggested', () => {
    openWith({ selectedId: 2 });

    fireEvent.press(screen.getByRole('button', { name: /Browse all currencies/ }));

    expect(screen.getByText('All currencies')).toBeTruthy();
    expect(rowCodes().slice(0, 4)).toEqual(['AUD', 'CAD', 'CHF', 'EUR']);
    expect(screen.getByRole('button', { name: 'Euro (EUR), selected' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to Suggested' })).toBeTruthy();

    expect(pressBack()).toBe(true);
    expect(screen.getByRole('header', { name: 'Suggested' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back to Suggested' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('searches every currency, exact matches first, and never picks one while typing', () => {
    openWith({ selectedId: 1, mark: 'Current' });

    search('franc');
    expect(screen.getByText('2 matches')).toBeTruthy();
    expect(rowCodes()).toEqual(['CHF', 'XOF']);

    search('$');
    expect(rowCodes()).toEqual(expect.arrayContaining(['USD', 'CAD', 'AUD']));
    expect(screen.getByRole('button', { name: 'US dollar (USD), current' })).toBeTruthy();

    search('EUR');
    expect(rowCodes()).toEqual(['EUR']);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('says when nothing matches, with one tertiary Clear search back to the list it came from', () => {
    openWith();

    search('xyz');
    expect(screen.getByText('No currency matches “xyz”')).toBeTruthy();
    expect(screen.getByText('Try a currency name, a code like EUR or a symbol like €.')).toBeTruthy();
    const clearButtons = screen.getAllByRole('button', { name: 'Clear search' });
    expect(clearButtons).toHaveLength(2);

    fireEvent.press(clearButtons[1]);
    expect(screen.getByText('Suggested')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: /Browse all currencies/ }));
    search('xyz');
    fireEvent.press(screen.getAllByRole('button', { name: 'Clear search' })[1]);
    expect(screen.getByText('All currencies')).toBeTruthy();
    expect(rowCodes()[0]).toBe('AUD');
  });

  it('says it couldn’t load, with its own Retry and no search, until the list loads', () => {
    const onRetry = jest.fn();
    openWith({ onRetry });

    expect(screen.getByText('Couldn’t load currencies. Check your connection and try again.')).toBeTruthy();
    expect(screen.queryByLabelText('Search all currencies')).toBeNull();
    expect(screen.queryByText('Suggested')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Retry loading currencies' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
