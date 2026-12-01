import { Keyboard, ScrollView } from 'react-native';
import { Provider } from 'react-redux';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Category } from '@api/dto';
import type { LimitModel } from '@api/models';
import { createAppStore } from '@redux/Store';
import { activateSpace } from '@redux/state/space/thunks';
import { AppColor, TransactionType } from '@shared/enums';
import LimitEditorSheet from './LimitEditorSheet';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-secure-store');
jest.mock('@gorhom/bottom-sheet', () => {
  const { ScrollView, TextInput } = jest.requireActual('react-native');

  return {
    BottomSheetScrollView: ScrollView,
    BottomSheetTextInput: TextInput,
    useBottomSheet: () => ({ close: jest.fn() }),
  };
});

const mockedRequest = jest.fn();
jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));

jest.useFakeTimers();

const category = (id: number, name: string): Category => ({
  id,
  name,
  transaction_type: TransactionType.EXPENSE,
  icon: 'grocery',
  color: AppColor.SLATE,
  is_active: 1,
  transaction_count: 0,
  limit: null,
  archived_at: null,
});

const food = category(1, 'Food');
const taxi = category(2, 'Taxi');

const limitModel = (id: number, name: string | null, categories: Category[]): LimitModel => ({
  id,
  name,
  amount: '100.00',
  spent: 0,
  inPercent: 0,
  categories: categories.map((item) => ({ id: item.id, name: item.name, icon: 'grocery', color: AppColor.SLATE })),
});

const TOTAL = limitModel(7, null, []);
const SINGLE = limitModel(8, null, [food]);
const GROUP = limitModel(9, 'Fun', [food, taxi]);

const respond = ({ url, method }: { url: string; method: string }) => {
  if (method === 'POST' || method === 'PUT') return Promise.resolve({ data: { id: 8 } });
  if (url.endsWith('/categories')) {
    return Promise.resolve({ data: { expenses: [food, taxi], incomes: [], archived: [] } });
  }
  return Promise.resolve({ data: { total: null, categories: [], over_allocation: null } });
};

const settle = () => act(async () => jest.runOnlyPendingTimersAsync());

const renderEditor = async (props: Parameters<typeof LimitEditorSheet>[0] = {}) => {
  const store = createAppStore();
  store.dispatch(activateSpace(1));

  render(
    <Provider store={store}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 400, height: 800 },
          insets: { top: 0, right: 0, bottom: 34, left: 0 },
        }}
      >
        <LimitEditorSheet {...props} />
      </SafeAreaProvider>
    </Provider>,
  );
  await settle();
};

const amountInput = () => screen.getByPlaceholderText('0');
const pasteAmount = async (text: string) => {
  fireEvent.changeText(amountInput(), text);
  await settle();
};
const save = async (label: string) => {
  fireEvent.press(screen.getByText(label));
  await settle();
};
const writes = () => mockedRequest.mock.calls.map(([config]) => config).filter(({ method }) => method !== 'GET');

// The keyboard's own events, as the system sends them.
const keyboardListeners = new Map<string, ((event: never) => void)[]>();
const emitKeyboard = (name: string, height: number) =>
  act(() =>
    (keyboardListeners.get(name) ?? []).forEach((listener) =>
      listener({ endCoordinates: { height, screenX: 0, screenY: 800 - height, width: 400 } } as never),
    ),
  );
const showKeyboard = () => emitKeyboard('keyboardWillShow', 300);
const hideKeyboard = () => emitKeyboard('keyboardWillHide', 0);

beforeEach(() => {
  keyboardListeners.clear();
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, listener: (event: never) => void) => {
    keyboardListeners.set(name, [...(keyboardListeners.get(name) ?? []), listener]);
    return {
      remove: () =>
        keyboardListeners.set(
          name,
          keyboardListeners.get(name)!.filter((l) => l !== listener),
        ),
    };
  }) as never);
  mockedRequest.mockReset();
  mockedRequest.mockImplementation(respond);
});

describe('amount', () => {
  it.each(['1,234.50', '1.234,50', '1 234,50', '1234.50'])('creates a limit of a pasted %j', async (pasted) => {
    await renderEditor();

    await pasteAmount(pasted);
    fireEvent.press(screen.getByText('Food'));
    await settle();
    expect(amountInput().props.value).toBe('1 234.50');
    await save('Create limit');

    expect(writes()).toEqual([
      expect.objectContaining({ method: 'POST', data: { amount: '1234.50', category_ids: [1] } }),
    ]);
  });

  it.each([
    ['total', TOTAL, { amount: '1234567', category_ids: [] }],
    ['category', SINGLE, { amount: '1234567', category_ids: [1] }],
    ['group', GROUP, { amount: '1234567', category_ids: [1, 2], name: 'Fun' }],
  ])('updates a %s limit to a pasted amount', async (_, limit, data) => {
    await renderEditor({ limit });

    await pasteAmount('1.234.567');
    await save('Save changes');

    expect(writes()).toEqual([expect.objectContaining({ method: 'PUT', data })]);
  });

  it.each(['1,234', '$1,234.567', '12.345', '1.2.3', '12 50', '5k'])(
    'keeps the amount it had when %j is pasted over it',
    async (pasted) => {
      await renderEditor({ limit: SINGLE });

      await pasteAmount(pasted);
      expect(amountInput().props.value).toBe('100.00');
      await save('Save changes');

      expect(writes()).toEqual([expect.objectContaining({ data: { amount: '100.00', category_ids: [1] } })]);
    },
  );

  it('takes an amount typed a key at a time, and one deleted to nothing', async () => {
    await renderEditor({ limit: TOTAL });

    for (const text of ['', '.', '0.', '0.5', '']) await pasteAmount(text);
    expect(amountInput().props.value).toBe('');
    expect(screen.getByText('Enter an amount')).toBeTruthy();

    for (const text of ['1', '12', '123', '1234', '1 2345']) await pasteAmount(text);
    expect(amountInput().props.value).toBe('12 345');
  });
});

describe('keyboard', () => {
  const isSaveInForm = (label = 'Create limit') =>
    within(screen.UNSAFE_getByType(ScrollView)).queryByText(label) !== null;
  const done = () => screen.queryByTestId('keyboard-done');

  it('shows Done only while the amount has focus and the keyboard is up', async () => {
    await renderEditor();
    expect(done()).toBeNull();

    fireEvent(amountInput(), 'focus');
    expect(done()).toBeNull();
    showKeyboard();
    expect(done()).toBeTruthy();

    hideKeyboard();
    expect(done()).toBeNull();
  });

  it('has no Done on the group name, and has it back on the amount', async () => {
    await renderEditor({ limit: GROUP });
    const name = screen.getByDisplayValue('Fun');

    fireEvent(amountInput(), 'focus');
    showKeyboard();
    expect(done()).toBeTruthy();

    fireEvent(amountInput(), 'blur');
    fireEvent(name, 'focus');
    expect(done()).toBeNull();

    fireEvent(name, 'blur');
    fireEvent(amountInput(), 'focus');
    expect(done()).toBeTruthy();
  });

  it('dismisses the keyboard with Done and leaves the values as they are', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    await renderEditor({ limit: GROUP });

    fireEvent(amountInput(), 'focus');
    showKeyboard();
    await pasteAmount('1,234.50');
    fireEvent.press(screen.getByTestId('keyboard-done'));
    expect(dismiss).toHaveBeenCalledTimes(1);

    fireEvent(amountInput(), 'blur');
    hideKeyboard();
    expect(amountInput().props.value).toBe('1 234.50');
    expect(screen.getByDisplayValue('Fun')).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it('ends the form with Save while the keyboard is up, and pins it below the form after', async () => {
    await renderEditor();
    expect(isSaveInForm()).toBe(false);

    fireEvent(amountInput(), 'focus');
    showKeyboard();
    expect(isSaveInForm()).toBe(true);

    fireEvent(amountInput(), 'blur');
    hideKeyboard();
    expect(isSaveInForm()).toBe(false);
    expect(screen.getAllByText('Create limit')).toHaveLength(1);
  });
});
