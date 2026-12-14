import { Text } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Category } from '@api/dto';
import { resetSheets, withSheetHost } from '@components/ConfirmationSheet/testing';
import { createToastRecorder } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { activateSpace } from '@redux/state/space/thunks';
import { AppColor, ScreenNames, TransactionType } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import CategoryEditorScreen from './CategoryEditorScreen';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);
jest.mock('expo-secure-store');

const mockToasts = createToastRecorder();
jest.mock('@hooks/useToast', () => () => mockToasts.toast);

const mockedRequest = jest.fn();
jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));

jest.useFakeTimers();

const METRICS = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };

const gifts: Category = {
  id: 9,
  name: 'Gifts',
  transaction_type: TransactionType.EXPENSE,
  icon: 'Gifts',
  color: '#C2416B',
  is_active: 1,
  transaction_count: 4,
  limit: null,
  archived_at: null,
};

type Answer = (config: { method?: string; url: string; data?: unknown }) => Promise<unknown>;
let answerWrite: Answer;

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();
const routeNames = () => navigationRef.getRootState()?.routes.map(({ name }) => name) ?? [];
const CATEGORIES_ONLY = [ScreenNames.CATEGORIES_SCREEN];
const WITH_EDITOR = [ScreenNames.CATEGORIES_SCREEN, ScreenNames.CATEGORY_EDITOR_SCREEN];

const renderEditor = async (params: Omit<RootStackParamList[ScreenNames.CATEGORY_EDITOR_SCREEN], 'spaceId'>) => {
  const store = createAppStore();
  store.dispatch(activateSpace(1));

  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Provider store={store}>
        {withSheetHost(
          <NavigationContainer ref={navigationRef}>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name={ScreenNames.CATEGORIES_SCREEN}>{() => <Text>Categories list</Text>}</Stack.Screen>
              <Stack.Screen name={ScreenNames.CATEGORY_EDITOR_SCREEN} component={CategoryEditorScreen} />
            </Stack.Navigator>
          </NavigationContainer>,
        )}
      </Provider>
    </SafeAreaProvider>,
  );
  await settle();
  act(() => navigationRef.navigate(ScreenNames.CATEGORY_EDITOR_SCREEN, { spaceId: 1, ...params }));
  await settle();

  return { store };
};

const settle = () => act(async () => jest.advanceTimersByTimeAsync(50));
const writes = () =>
  mockedRequest.mock.calls
    .map(([{ method, url, data }]) => ({ method, url, data }))
    .filter(({ method }) => method && method.toUpperCase() !== 'GET');
const nameField = () => screen.getByPlaceholderText('My category');
const pressBack = (label = 'Back to Categories') => fireEvent.press(screen.getByRole('button', { name: label }));
const asked = () => screen.queryAllByRole('header', { name: /\?$/ }).map(({ props }) => props.children);

beforeEach(() => {
  mockedRequest.mockReset();
  mockToasts.clear();
  resetSheets();
  answerWrite = () => Promise.resolve({ data: gifts });
  mockedRequest.mockImplementation((config: { method?: string; url: string }) =>
    !config.method || config.method.toUpperCase() === 'GET'
      ? Promise.resolve({ data: { expenses: [gifts], incomes: [], archived: [] } })
      : answerWrite(config),
  );
});

describe('New category', () => {
  it('is a pushed screen with Back to Categories, the type of the active segment preselected', async () => {
    await renderEditor({ transactionType: TransactionType.INCOME });

    expect(screen.getByRole('header', { name: 'New category' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to Categories' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Income' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('Create category')).toBeTruthy();
    expect(screen.queryByText('Delete category')).toBeNull();
  });

  it('creates a category with a custom colour, its name, type and icon kept through the picker, and goes back', async () => {
    await renderEditor({ transactionType: TransactionType.EXPENSE });

    fireEvent.changeText(nameField(), 'Coffee runs');
    fireEvent.press(screen.getByRole('radio', { name: 'Custom colour' }));
    fireEvent.changeText(screen.getByLabelText('Hex colour'), '#0f8f8a');

    // Picked, not applied: the header still names the draft's colour.
    expect(screen.getAllByText('Slate').length).toBeGreaterThan(0);
    fireEvent.press(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('Custom · #0F8F8A')).toBeTruthy();
    expect(nameField().props.value).toBe('Coffee runs');

    fireEvent.press(screen.getByText('Create category'));
    await settle();

    expect(writes()).toEqual([
      {
        method: 'POST',
        url: '/spaces/1/categories',
        data: { name: 'Coffee runs', transaction_type: 'expense', icon: 'Other', color: '#0F8F8A' },
      },
    ]);
    expect(routeNames()).toEqual(CATEGORIES_ONLY);
    expect(mockToasts.shown).toEqual([]);
  });

  it('leaves at once when nothing was typed', async () => {
    await renderEditor({ transactionType: TransactionType.EXPENSE });

    pressBack();
    await settle();

    expect(asked()).toEqual([]);
    expect(routeNames()).toEqual(CATEGORIES_ONLY);
  });

  it('asks before it drops changes, from Back and from the swipe, and stays on Keep editing', async () => {
    await renderEditor({ transactionType: TransactionType.EXPENSE });
    fireEvent.changeText(nameField(), 'Coffee');

    pressBack();
    await settle();
    expect(asked()).toEqual(['Discard changes?']);
    expect(screen.getByText('This category won’t be created.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
    await settle();
    expect(routeNames()).toEqual(WITH_EDITOR);
    expect(nameField().props.value).toBe('Coffee');

    act(() => navigationRef.goBack());
    await settle();
    expect(asked()).toEqual(['Discard changes?']);
    fireEvent.press(screen.getByRole('button', { name: 'Discard changes' }));
    await settle();

    expect(routeNames()).toEqual(CATEGORIES_ONLY);
    expect(writes()).toEqual([]);
  });

  it('keeps the screen with the error above Create category when the save fails, and holds Back meanwhile', async () => {
    let fail: (reason: unknown) => void = () => {};
    answerWrite = () => new Promise((_resolve, reject) => (fail = reject));
    await renderEditor({ transactionType: TransactionType.EXPENSE });
    fireEvent.changeText(nameField(), 'Coffee');

    fireEvent.press(screen.getByText('Create category'));
    await settle();
    expect(screen.getByRole('button', { name: 'Back to Categories' })).toBeDisabled();
    act(() => navigationRef.goBack());
    await settle();
    expect(routeNames()).toEqual(WITH_EDITOR);
    expect(asked()).toEqual([]);

    await act(async () => fail({ response: { status: 400, data: { statusCode: 400, message: 'Name taken' } } }));
    await settle();

    expect(routeNames()).toEqual(WITH_EDITOR);
    expect(screen.getByText('Name taken')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to Categories' })).toBeEnabled();
  });

  it('goes when the space changes, and a late answer changes nothing', async () => {
    let succeed: (value: unknown) => void = () => {};
    answerWrite = () => new Promise((resolve) => (succeed = resolve));
    const { store } = await renderEditor({ transactionType: TransactionType.EXPENSE });
    fireEvent.changeText(nameField(), 'Coffee');
    fireEvent.press(screen.getByText('Create category'));
    await settle();

    act(() => {
      store.dispatch(activateSpace(2));
    });
    await settle();
    expect(routeNames()).toEqual(CATEGORIES_ONLY);
    expect(asked()).toEqual([]);

    act(() =>
      navigationRef.navigate(ScreenNames.CATEGORY_EDITOR_SCREEN, {
        spaceId: 2,
        transactionType: TransactionType.EXPENSE,
      }),
    );
    await settle();
    await act(async () => succeed({ data: gifts }));
    await settle();

    expect(routeNames()).toEqual(WITH_EDITOR);
    expect(nameField().props.value).toBe('');
  });
});

describe('Edit category', () => {
  it('locks the type, saves the changes and goes back', async () => {
    await renderEditor({ categoryId: 9, transactionType: TransactionType.EXPENSE });

    expect(screen.getByRole('header', { name: 'Edit category' })).toBeTruthy();
    expect(screen.getByText('LOCKED')).toBeTruthy();
    expect(screen.getByText('Custom · #C2416B')).toBeTruthy();

    fireEvent.press(screen.getByRole('radio', { name: 'Clay' }));
    fireEvent.press(screen.getByText('Save changes'));
    await settle();

    expect(writes()).toEqual([
      { method: 'PUT', url: '/spaces/1/categories/9', data: { name: 'Gifts', icon: 'Gifts', color: AppColor.CLAY } },
    ]);
    expect(routeNames()).toEqual(CATEGORIES_ONLY);
  });

  it('reopens a saved custom colour and keeps an applied one to send again after a failed save', async () => {
    let calls = 0;
    answerWrite = () => (calls++ === 0 ? Promise.reject(new Error('Network Error')) : Promise.resolve({ data: gifts }));
    await renderEditor({ categoryId: 9, transactionType: TransactionType.EXPENSE });

    fireEvent.press(screen.getByRole('radio', { name: 'Custom colour' }));
    expect(screen.getByText('Saved: #C2416B')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Hex colour'), '#3A7BD5');
    fireEvent.press(screen.getByRole('button', { name: 'Apply' }));
    fireEvent.press(screen.getByText('Save changes'));
    await settle();
    expect(routeNames()).toEqual(WITH_EDITOR);
    fireEvent.press(screen.getByText('Save changes'));
    await settle();

    expect(writes().map(({ data }) => data)).toEqual([
      { name: 'Gifts', icon: 'Gifts', color: '#3A7BD5' },
      { name: 'Gifts', icon: 'Gifts', color: '#3A7BD5' },
    ]);
    expect(routeNames()).toEqual(CATEGORIES_ONLY);
  });

  it('archives from Delete category over the screen, then returns to Categories with the result', async () => {
    answerWrite = () => Promise.resolve({ data: { archived: true } });
    await renderEditor({ categoryId: 9, transactionType: TransactionType.EXPENSE });

    fireEvent.press(screen.getByText('Delete category'));
    await settle();
    expect(asked()).toEqual(['Archive “Gifts”?']);
    expect(routeNames()).toEqual(WITH_EDITOR);

    fireEvent.press(screen.getByRole('button', { name: 'Archive category' }));
    await settle();

    expect(writes()).toEqual([{ method: 'DELETE', url: '/spaces/1/categories/9', data: undefined }]);
    expect(routeNames()).toEqual(CATEGORIES_ONLY);
    expect(mockToasts.shown).toEqual([
      { message: { tone: 'success', text: '“Gifts” archived' }, when: 'afterNavigation' },
    ]);
  });
});
