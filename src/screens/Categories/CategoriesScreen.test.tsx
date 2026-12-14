import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions, FlatList, RefreshControl, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Category, GetCategoriesResponse } from '@api/dto';
import ScreenFrame from '@components/ScreenFrame/ScreenFrame';
import { REFRESH_COOLDOWN_MS } from '@hooks/useScreenRefresh';
import { createAppStore } from '@redux/Store';
import { activateSpace } from '@redux/state/space/thunks';
import { AppColor, ScreenNames, TransactionType } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import CategoriesScreen from './CategoriesScreen';
import { listBottomGap, listTopGap } from './style';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@gorhom/bottom-sheet/mock'));
jest.mock('expo-secure-store');

// The draggable list as its plain list, which hands its props on.
const mockDraggable: {
  props?: { onDragEnd: (params: { data: { id: number }[] }) => void; data: { id: number }[]; containerStyle?: object };
} = {};
jest.mock('react-native-draggable-flatlist', () => {
  const { FlatList: List } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');

  return {
    __esModule: true,
    default: ({ renderItem, ...props }: { renderItem: (params: object) => unknown; onDragEnd: never; data: never }) => {
      mockDraggable.props = props;
      return createElement(List, {
        ...props,
        renderItem: ({ item }: { item: unknown }) => renderItem({ item, drag: () => {}, isActive: false }),
      });
    },
  };
});

const mockedRequest = jest.fn();
jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));

jest.useFakeTimers();

const category = (id: number, name: string, overrides: Partial<Category> = {}): Category => ({
  id,
  name,
  transaction_type: TransactionType.EXPENSE,
  icon: 'Grocery',
  color: AppColor.SLATE,
  is_active: 1,
  transaction_count: 0,
  limit: null,
  archived_at: null,
  ...overrides,
});

const food = category(1, 'Food');
const taxi = category(2, 'Taxi');
const salary = category(3, 'Salary', { transaction_type: TransactionType.INCOME });
const gym = category(4, 'Old gym', { is_active: 0, archived_at: '2026-01-01T00:00:00.000Z' });

const all = (overrides: Partial<GetCategoriesResponse> = {}): GetCategoriesResponse => ({
  expenses: [],
  incomes: [],
  archived: [],
  ...overrides,
});

let answer: () => Promise<unknown>;
const answerWith = (data: GetCategoriesResponse) => {
  answer = () => Promise.resolve({ data });
};
const reads = () =>
  mockedRequest.mock.calls.filter(([{ method, url }]) => !isWrite(method) && isCategories(url)).length;
const writes = () => mockedRequest.mock.calls.map(([config]) => config).filter(({ method }) => isWrite(method));
const isWrite = (method?: string) => !!method && method.toUpperCase() !== 'GET';
const isCategories = (url: string) => url.endsWith('/categories');

const settle = () => act(async () => jest.advanceTimersByTimeAsync(50));
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();
const renderEditor = () => <Text>Category editor</Text>;

const renderScreen = async (data: GetCategoriesResponse, bottomInset = 0) => {
  answerWith(data);
  const store = createAppStore();
  store.dispatch(activateSpace(1));

  render(
    <Provider store={store}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 400, height: 800 },
          insets: { top: 0, right: 0, bottom: bottomInset, left: 0 },
        }}
      >
        <NavigationContainer ref={navigationRef}>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name={ScreenNames.CATEGORIES_SCREEN} component={CategoriesScreen} />
            <Stack.Screen name={ScreenNames.CATEGORY_EDITOR_SCREEN}>{renderEditor}</Stack.Screen>
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </Provider>,
  );
  await settle();
};

const control = () => screen.UNSAFE_getByType(FlatList).props.refreshControl.props;
const isSpinning = () => screen.UNSAFE_getByType(RefreshControl).props.refreshing;
const pull = async () => {
  act(() => control().onRefresh());
  await settle();
};
const search = (text: string) => fireEvent.changeText(screen.getByPlaceholderText('Search categories'), text);
const sortBy = () => screen.getByRole('button', { name: /^Sort by: / });
const chooseSort = (label: string) => {
  fireEvent.press(sortBy());
  fireEvent.press(screen.getByRole('menuitem', { name: label }));
};

beforeEach(() => {
  mockDraggable.props = undefined;
  mockedRequest.mockReset();
  mockedRequest.mockImplementation(({ method, url }: { method?: string; url: string }) =>
    !isWrite(method) && isCategories(url) ? answer() : Promise.resolve({ data: null }),
  );
});

describe('a pull on an empty result', () => {
  it.each([
    ['expenses', null, 'No categories yet', { expenses: [food] }, 'Food'],
    ['income', 'Income', 'No categories yet', { incomes: [salary] }, 'Salary'],
    ['archived', 'Archived', 'Nothing archived', { archived: [gym] }, 'Old gym'],
  ])('shows the first category of %s in place', async (_, segment, title, next, name) => {
    await renderScreen(all());
    if (segment) fireEvent.press(screen.getByText(segment));
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.queryByText(/^Restoring puts a category back/)).toBeNull();

    answerWith(all(next));
    await pull();

    expect(reads()).toBe(2);
    expect(screen.getByText(name)).toBeTruthy();
    expect(screen.queryByText(title)).toBeNull();
  });

  it('shows the first match of a search in place, the search kept', async () => {
    await renderScreen(all({ expenses: [food] }));
    search('tax');
    expect(screen.getByText('No matches')).toBeTruthy();
    expect(screen.getByText('0 of 1 expense categories')).toBeTruthy();

    answerWith(all({ expenses: [food, taxi] }));
    await pull();

    expect(screen.getByText('Taxi')).toBeTruthy();
    expect(screen.queryByText('Food')).toBeNull();
    expect(screen.getByText('1 of 2 expense categories')).toBeTruthy();
  });

  it('works in the manual order too', async () => {
    await renderScreen(all());
    chooseSort('Manual order');
    expect(mockDraggable.props?.data).toEqual([]);
    expect(screen.getByText('No categories yet')).toBeTruthy();

    answerWith(all({ expenses: [food] }));
    await pull();

    expect(screen.getByText('Food')).toBeTruthy();
  });

  it('spins until its request has come back, also as the list fills', async () => {
    await renderScreen(all());
    let resolve: (value: unknown) => void = () => {};
    answer = () => new Promise((done) => (resolve = done));

    await pull();
    await wait(2000);
    expect(isSpinning()).toBe(true);
    expect(screen.getByText('No categories yet')).toBeTruthy();

    await act(async () => resolve({ data: all({ expenses: [food] }) }));
    await settle();
    expect(isSpinning()).toBe(false);
    expect(screen.getByText('Food')).toBeTruthy();
  });

  it('asks again only after the cooldown', async () => {
    await renderScreen(all());

    await pull();
    await wait(1000);
    await pull();
    expect(reads()).toBe(2);
    expect(isSpinning()).toBe(true);
    await wait(1000);
    expect(isSpinning()).toBe(false);

    await wait(REFRESH_COOLDOWN_MS);
    await pull();
    expect(reads()).toBe(3);
  });

  it('keeps the empty result through a failed refresh, and takes the next one', async () => {
    await renderScreen(all());
    answer = () => Promise.reject({ response: { status: 400, data: { statusCode: 400, message: 'No' } } });

    await pull();
    await wait(1000);
    expect(isSpinning()).toBe(false);
    expect(screen.getByText('No categories yet')).toBeTruthy();
    expect(screen.queryByText("Couldn't load categories")).toBeNull();

    answerWith(all({ expenses: [food] }));
    await wait(REFRESH_COOLDOWN_MS);
    await pull();
    expect(screen.getByText('Food')).toBeTruthy();
  });
});

it('offers Retry, not the list, when the first load failed', async () => {
  mockedRequest.mockImplementation(() =>
    Promise.reject({ response: { status: 400, data: { statusCode: 400, message: 'No' } } }),
  );
  await renderScreen(all());
  await wait(1000);

  expect(screen.getByText("Couldn't load categories")).toBeTruthy();
  expect(screen.UNSAFE_queryByType(FlatList)).toBeNull();
});

it('submits the complete order after a drag, a search typed in the manual order included', async () => {
  await renderScreen(all({ expenses: [food, taxi, category(5, 'Fun')] }));
  chooseSort('Manual order');
  search('tax');

  const data = mockDraggable.props!.data;
  expect(data.map(({ id }) => id)).toEqual([1, 2, 5]);
  await act(async () => mockDraggable.props!.onDragEnd({ data: [data[2], data[0], data[1]] }));
  await settle();

  expect(writes()).toEqual([
    expect.objectContaining({ url: '/spaces/1/categories/reorder', data: { category_ids: [5, 1, 2] } }),
  ]);
});

it('lets the manual list fill the screen below its controls', async () => {
  await renderScreen(all({ expenses: [food, taxi] }));
  chooseSort('Manual order');

  expect(mockDraggable.props?.data.map(({ id }) => id)).toEqual([1, 2]);
  expect(StyleSheet.flatten(mockDraggable.props?.containerStyle)).toMatchObject({ flex: 1 });
});

it.each([
  ['Most used', null],
  ['Manual order', 'Most used'],
  ['Archived', 'Archived'],
])('runs the %s list under the bottom edge, its end clear of the inset', async (_, tap) => {
  await renderScreen(all({ expenses: [food], archived: [gym] }), 34);
  if (tap === 'Most used') chooseSort('Manual order');
  else if (tap) fireEvent.press(screen.getByText(tap));

  expect(screen.UNSAFE_getByType(ScreenFrame).props.edges).not.toContain('bottom');
  const content = StyleSheet.flatten(screen.UNSAFE_getByType(FlatList).props.contentContainerStyle);
  expect(content.paddingBottom).toBe(34 + listBottomGap(Dimensions.get('window')));
});

describe('the glass header', () => {
  const header = () => within(screen.getByTestId('pushed-header-rows'));
  const contentTop = () => StyleSheet.flatten(screen.UNSAFE_getByType(FlatList).props.contentContainerStyle).paddingTop;
  const measureRows = (height: number) =>
    fireEvent(screen.getByTestId('pushed-header-rows'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height } },
    });

  it('holds Back, the title, sorting, search and the segments in one layer', async () => {
    await renderScreen(all({ expenses: [food] }));

    expect(header().getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(header().getByRole('header')).toHaveTextContent('Categories');
    expect(header().getByRole('button', { name: /^Sort by: / })).toBeTruthy();
    expect(header().getByPlaceholderText('Search categories')).toBeTruthy();
    expect(header().getByText('Expenses')).toBeTruthy();
    expect(header().getByText('Archived')).toBeTruthy();
    expect(within(screen.UNSAFE_getByType(FlatList)).queryByPlaceholderText('Search categories')).toBeNull();
  });

  it('puts the result line inside the header, between search and the segments', async () => {
    await renderScreen(all({ expenses: [food, taxi] }));
    search('tax');

    expect(header().getByText('1 of 2 expense categories')).toBeTruthy();
  });

  it('starts the list below the header and scrolls it under it, following the header as it grows', async () => {
    await renderScreen(all({ expenses: [food] }));
    measureRows(180);

    const gap = listTopGap(Dimensions.get('window'));
    expect(contentTop()).toBe(180 + gap);
    expect(screen.UNSAFE_getByType(FlatList).props.scrollIndicatorInsets).toMatchObject({ top: 180 });
    expect(control().progressViewOffset).toBe(180);

    // Larger text, or the result line, makes the header taller; the list moves by exactly that much.
    measureRows(260);
    expect(contentTop()).toBe(260 + gap);
  });

  it('keeps search and the segments over the load error', async () => {
    mockedRequest.mockImplementation(() =>
      Promise.reject({ response: { status: 400, data: { statusCode: 400, message: 'No' } } }),
    );
    await renderScreen(all());
    await wait(1000);

    expect(screen.getByText("Couldn't load categories")).toBeTruthy();
    expect(header().getByPlaceholderText('Search categories')).toBeTruthy();
    expect(header().getByText('Income')).toBeTruthy();
  });
});

describe('Sort by', () => {
  const option = (label: string) => screen.getByRole('menuitem', { name: label });
  const names = () => screen.UNSAFE_getByType(FlatList).props.data.map(({ name }: { name: string }) => name);
  const busy = category(6, 'Busy', { transaction_count: 9 });
  const quiet = category(7, 'Quiet', { transaction_count: 1 });

  it('shows the current order and opens a menu with both, the current one checked', async () => {
    await renderScreen(all({ expenses: [food] }));
    expect(sortBy()).toHaveTextContent('Most used');
    expect(sortBy().props.accessibilityState).toEqual({ expanded: false });

    fireEvent.press(sortBy());

    expect(sortBy().props.accessibilityState).toEqual({ expanded: true });
    expect(screen.getByTestId('sort-menu').props).toMatchObject({
      accessibilityRole: 'menu',
      accessibilityLabel: 'Sort by',
    });
    expect(option('Most used').props.accessibilityState).toEqual({ checked: true });
    expect(option('Manual order').props.accessibilityState).toEqual({ checked: false });
    expect(screen.getByText('By number of transactions, highest first')).toBeTruthy();
    expect(screen.getByText('Your saved order · drag to reorder')).toBeTruthy();
  });

  it('orders Most used by the number of transactions, highest first, and Manual order as saved', async () => {
    await renderScreen(all({ expenses: [quiet, food, busy] }));
    expect(names()).toEqual(['Busy', 'Quiet', 'Food']);

    chooseSort('Manual order');

    expect(sortBy()).toHaveTextContent('Manual order');
    expect(mockDraggable.props?.data.map(({ id }) => id)).toEqual([7, 1, 6]);
    expect(screen.queryByTestId('sort-menu')).toBeNull();

    chooseSort('Most used');
    expect(names()).toEqual(['Busy', 'Quiet', 'Food']);
  });

  it('closes unchanged on a tap outside', async () => {
    await renderScreen(all({ expenses: [food] }));
    fireEvent.press(sortBy());

    // The card is modal for a screen reader, which closes it with its escape gesture instead.
    fireEvent.press(screen.getByTestId('sort-menu-backdrop', { includeHiddenElements: true }));

    expect(screen.queryByTestId('sort-menu')).toBeNull();
    expect(sortBy()).toHaveTextContent('Most used');
  });

  it('closes unchanged on the screen reader’s escape gesture', async () => {
    await renderScreen(all({ expenses: [food] }));
    fireEvent.press(sortBy());

    fireEvent(screen.getByTestId('sort-menu'), 'accessibilityEscape');

    expect(screen.queryByTestId('sort-menu')).toBeNull();
  });

  it('is hidden in Archived', async () => {
    await renderScreen(all({ expenses: [food], archived: [gym] }));

    fireEvent.press(screen.getByText('Archived'));

    expect(screen.queryByRole('button', { name: /^Sort by: / })).toBeNull();
  });

  it('shows drag handles only in Manual order', async () => {
    await renderScreen(all({ expenses: [food] }));
    expect(mockDraggable.props).toBeUndefined();

    chooseSort('Manual order');

    expect(mockDraggable.props?.data).toHaveLength(1);
  });
});

describe('the category editor', () => {
  const opened = () => navigationRef.getCurrentRoute();

  it.each([
    ['expense', 'Expenses', TransactionType.EXPENSE],
    ['income', 'Income', TransactionType.INCOME],
  ])('opens New for an %s category from the button of that segment', async (kind, segment, transactionType) => {
    await renderScreen(all({ expenses: [food], incomes: [salary] }));
    fireEvent.press(screen.getByRole('tab', { name: new RegExp(`^${segment}`) }));

    fireEvent.press(screen.getByRole('button', { name: `New ${kind} category` }));
    await settle();

    expect(opened()).toMatchObject({
      name: ScreenNames.CATEGORY_EDITOR_SCREEN,
      params: { spaceId: 1, transactionType },
    });
    expect(opened()?.params).not.toHaveProperty('categoryId');
  });

  it('opens Edit for a tapped category with its type', async () => {
    await renderScreen(all({ expenses: [food], incomes: [salary] }));
    fireEvent.press(screen.getByRole('tab', { name: /^Income/ }));

    fireEvent.press(screen.getByText('Salary'));
    await settle();

    expect(opened()).toMatchObject({
      name: ScreenNames.CATEGORY_EDITOR_SCREEN,
      params: { spaceId: 1, categoryId: 3, transactionType: TransactionType.INCOME },
    });
  });
});
