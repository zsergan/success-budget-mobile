import { BackHandler } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Space } from '@api/dto';
import { resetSheets, withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { currencyApi } from '@redux/state/currency/api';
import { loginMe } from '@redux/state/auth/thunks';
import { spaceSelected } from '@redux/state/space/thunks';
import { SpaceType } from '@shared/enums';
import SpaceCurrencyRow from './SpaceCurrencyRow';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);

const mockedRequest = jest.fn();

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');

jest.useFakeTimers();

const USD = { id: 7, code: 'USD', name: 'US dollar' };
const EUR = { id: 9, code: 'EUR', name: 'Euro' };

const space = (role: Space['role']): Space => ({
  id: 3,
  name: 'Family',
  type: SpaceType.GROUP,
  currency: USD,
  created_at: '2026-01-01T00:00:00.000Z',
  role,
  member_count: 2,
});

const metrics = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, right: 0, bottom: 34, left: 0 },
};

const patches = () =>
  mockedRequest.mock.calls.map(([config]) => config).filter(({ method }: { method: string }) => method === 'PATCH');

const currencyRequests = () => mockedRequest.mock.calls.filter(([{ url }]) => url === '/currencies').length;

const failure = () =>
  Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'boom', path: '', timestamp: '' } } });

let answerCurrencies: () => Promise<{ data: unknown }>;
let answerPatch: (role: Space['role']) => Promise<{ data: unknown }>;
let answerSpaces: () => Promise<{ data: unknown }>;

const renderRow = async (role: Space['role']) => {
  mockedRequest.mockImplementation(async ({ url, method }: { url: string; method: string }) => {
    if (url === '/currencies') return answerCurrencies();
    if (method === 'PATCH') return answerPatch(role);
    if (url === '/spaces') return answerSpaces();

    return { data: [] };
  });
  const store = createAppStore();
  store.dispatch(loginMe.fulfilled('token', 'login', { email: 'anna@example.com', password: 'password1' }));
  store.dispatch(spaceSelected(3));

  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Provider store={store}>{withSheetHost(withToasts(<SpaceCurrencyRow space={space(role)} />))}</Provider>
    </SafeAreaProvider>,
  );
  await act(async () => {});

  return store;
};

// RTK Query tells its subscribers on timers.
const settle = () => act(() => jest.advanceTimersByTimeAsync(50));
const openPicker = () => act(async () => void fireEvent.press(screen.getByText('Space currency')));
const retryButton = () => screen.queryByRole('button', { name: 'Retry loading currencies' });

beforeEach(() => {
  jest.clearAllMocks();
  resetSheets();
  answerCurrencies = async () => ({ data: [USD, EUR] });
  answerPatch = async (role) => ({ data: { ...space(role), currency: EUR } });
  answerSpaces = async () => ({ data: [space('owner')] });
});

afterEach(() => jest.restoreAllMocks());

it('shows the currency by its symbol and code', async () => {
  await renderRow('owner');

  expect(screen.getByText('$ USD')).toBeTruthy();
  expect(screen.getByLabelText('Space currency: US dollar. Change')).toBeTruthy();
});

it('lets the owner pick another currency and change it once confirmed', async () => {
  await renderRow('owner');

  await act(async () => void fireEvent.press(screen.getByText('Space currency')));
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Euro (EUR)' })));

  expect(await screen.findByText('Change the currency to EUR?')).toBeTruthy();
  expect(patches()).toEqual([]);

  await act(async () => void fireEvent.press(screen.getByText('Change to EUR')));

  expect(patches()).toEqual([expect.objectContaining({ url: '/spaces/3/currency', data: { currency_id: 9 } })]);
  await settle();
  expect(screen.queryByText('Change the currency to EUR?')).toBeNull();
});

describe('a change that does not go through', () => {
  const askForEuro = async () => {
    await openPicker();
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Euro (EUR)' })));
    await settle();
  };
  const changeToEuro = async () => {
    await act(async () => void fireEvent.press(screen.getByText('Change to EUR')));
    await settle();
  };

  it('stays open with the server’s refusal and lets the owner try again', async () => {
    answerPatch = () => failure() as never;
    await renderRow('owner');
    await askForEuro();
    await changeToEuro();

    expect(screen.getByText(/The server declined the change, so the space still uses USD/)).toBeTruthy();
    expect(screen.getByText('Change to EUR')).toBeTruthy();
  });

  it('sends nothing while confirmed offline', async () => {
    jest.mocked(NetInfo.fetch).mockResolvedValueOnce({ isConnected: false } as never);
    await renderRow('owner');
    await askForEuro();
    await changeToEuro();

    expect(screen.getByText(/Couldn’t reach the server/)).toBeTruthy();
    expect(patches()).toEqual([]);
  });

  it('never claims the old currency stayed after a lost answer: Check again reads the space', async () => {
    answerPatch = () => Promise.reject({ message: 'Network Error' });
    await renderRow('owner');
    await askForEuro();
    await changeToEuro();

    expect(screen.getByText(/Couldn’t confirm the change/)).toBeTruthy();
    expect(screen.queryByText('Change to EUR')).toBeNull();

    answerSpaces = async () => ({ data: [{ ...space('owner'), currency: EUR }] });
    await act(async () => void fireEvent.press(screen.getByText('Check again')));
    await settle();

    expect(patches()).toHaveLength(1);
    expect(screen.queryByText('Change the currency to EUR?')).toBeNull();
  });

  it('says which currency the space uses now only after reading it', async () => {
    answerPatch = () => Promise.reject({ message: 'Network Error' });
    await renderRow('owner');
    await askForEuro();
    await changeToEuro();

    await act(async () => void fireEvent.press(screen.getByText('Check again')));
    await settle();

    expect(screen.getByText('The space uses USD now. To use EUR, change it again.')).toBeTruthy();
    expect(screen.queryByText(/didn’t go through/)).toBeNull();
    expect(screen.getByText('Change to EUR')).toBeTruthy();
    expect(patches()).toHaveLength(1);
  });

  it('keeps the outcome open when the read fails, whatever was cached, and settles on a later read', async () => {
    answerPatch = () => Promise.reject({ message: 'Network Error' });
    await renderRow('owner');
    await askForEuro();
    await changeToEuro();

    answerSpaces = () => Promise.reject({ message: 'Network Error' });
    await act(async () => void fireEvent.press(screen.getByText('Check again')));
    await settle();

    expect(screen.getByText(/Couldn’t confirm the change/)).toBeTruthy();
    expect(screen.queryByText(/The space uses USD/)).toBeNull();
    expect(screen.getByText('Check again')).toBeTruthy();

    answerSpaces = async () => ({ data: [{ ...space('owner'), currency: EUR }] });
    await act(async () => void fireEvent.press(screen.getByText('Check again')));
    await settle();

    expect(screen.queryByText('Change the currency to EUR?')).toBeNull();
    expect(patches()).toHaveLength(1);
  });
});

it('changes nothing when the owner picks the current currency again', async () => {
  await renderRow('owner');

  await act(async () => void fireEvent.press(screen.getByText('Space currency')));
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'US dollar (USD), current' })));

  expect(screen.queryByText('Change the currency to USD?')).toBeNull();
  expect(patches()).toEqual([]);
});

it('tells a member that only the owner can change it, and opens nothing', async () => {
  await renderRow('member');

  expect(screen.getByText('Only the owner can change it')).toBeTruthy();
  await act(async () => void fireEvent.press(screen.getByText('Space currency')));

  expect(screen.queryByRole('button', { name: 'Euro (EUR)' })).toBeNull();
});

describe('the list of currencies', () => {
  it('shows it is loading, not an empty search, until the first answer', async () => {
    let release: () => void = () => {};
    answerCurrencies = () => new Promise((resolve) => (release = () => resolve({ data: [USD, EUR] })));
    await renderRow('owner');
    await openPicker();

    expect(screen.getByText('Loading currencies…')).toBeTruthy();
    expect(screen.queryByText(/No currency matches/)).toBeNull();
    expect(retryButton()).toBeNull();

    await act(async () => release());
    await settle();

    expect(screen.queryByText('Loading currencies…')).toBeNull();
    expect(screen.getByRole('button', { name: 'Euro (EUR)' })).toBeTruthy();
  });

  it('recovers from a failed load inside the open picker, asking once however often Retry is pressed', async () => {
    answerCurrencies = failure;
    await renderRow('owner');
    await settle();
    await openPicker();

    expect(screen.getByText(/^Couldn’t load currencies/)).toBeTruthy();
    expect(screen.queryByText(/No currency matches/)).toBeNull();

    let release: () => void = () => {};
    answerCurrencies = () => new Promise((resolve) => (release = () => resolve({ data: [USD, EUR] })));
    const button = retryButton()!;
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    await settle();

    expect(currencyRequests()).toBe(2);
    expect(retryButton()).toBeNull();
    expect(screen.getByText('Loading currencies…')).toBeTruthy();

    await act(async () => release());
    await settle();
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Euro (EUR)' })));

    expect(await screen.findByText('Change the currency to EUR?')).toBeTruthy();
    expect(patches()).toEqual([]);

    await act(async () => void fireEvent.press(screen.getByText('Change to EUR')));
    expect(patches()).toHaveLength(1);
  });

  it('offers the retry again when it fails too', async () => {
    answerCurrencies = failure;
    await renderRow('owner');
    await openPicker();

    await act(async () => void fireEvent.press(retryButton()!));
    await settle();

    expect(currencyRequests()).toBe(2);
    expect(screen.getByText(/^Couldn’t load currencies/)).toBeTruthy();
    expect(retryButton()).toBeTruthy();
    expect(patches()).toEqual([]);
  });

  it('keeps the loaded list through a background refetch, failed or not', async () => {
    const store = await renderRow('owner');
    await openPicker();

    answerCurrencies = failure;
    await act(async () => {
      await store.dispatch(currencyApi.endpoints.getCurrencies.initiate(undefined, { forceRefetch: true }));
    });
    await settle();

    expect(currencyRequests()).toBe(2);
    expect(screen.getByRole('button', { name: 'Euro (EUR)' })).toBeTruthy();
    expect(screen.queryByText(/^Couldn’t load currencies/)).toBeNull();
  });

  it('keeps the search-empty text for a loaded list nothing in matches', async () => {
    await renderRow('owner');
    await openPicker();

    fireEvent.changeText(screen.getByLabelText('Search all currencies'), 'zzz');

    expect(screen.getByText('No currency matches “zzz”')).toBeTruthy();
    expect(retryButton()).toBeNull();
  });

  it('closes on Android Back from a failed load, which a later opening still offers to retry', async () => {
    const handlers: (() => boolean | null | undefined)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler as never);
      return { remove: () => void handlers.splice(handlers.indexOf(handler as never), 1) };
    });
    answerCurrencies = failure;
    await renderRow('owner');
    await openPicker();

    act(() => expect(handlers.at(-1)?.()).toBe(true));
    expect(retryButton()).toBeNull();
    expect(handlers).toEqual([]);

    await openPicker();
    answerCurrencies = async () => ({ data: [USD, EUR] });
    await act(async () => void fireEvent.press(retryButton()!));
    await settle();

    expect(screen.getByRole('button', { name: 'Euro (EUR)' })).toBeTruthy();
    expect(patches()).toEqual([]);
  });
});
