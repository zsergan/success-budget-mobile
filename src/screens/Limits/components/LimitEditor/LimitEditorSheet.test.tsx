import { Provider } from 'react-redux';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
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

beforeEach(() => {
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
