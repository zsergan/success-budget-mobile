import type { ReactNode, Ref } from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import type { GetLimitsResponse, LimitView, Space } from '@api/dto';
import { SectionError } from '@components';
import { withSheetHost } from '@components/ConfirmationSheet/testing';
import { withToasts } from '@components/Toast/testing';
import { createAppStore } from '@redux/Store';
import { withProfile } from '@redux/state/profile/fixtures';
import { spaceApi } from '@redux/state/space/api';
import { activateSpace } from '@redux/state/space/thunks';
import { AppColor, SpaceType } from '@shared/enums';
import { colorThemes } from '@shared/theme';
import LimitsScreen from './LimitsScreen';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const { ScrollView, View } = jest.requireActual('react-native');

  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    { children }: { children: ReactNode },
    ref: Ref<unknown>,
  ) {
    const [isOpen, setOpen] = React.useState(false);
    React.useImperativeHandle(ref, () => ({ present: () => setOpen(true), dismiss: () => setOpen(false) }));
    return isOpen ? children : null;
  });

  return {
    BottomSheetModal,
    BottomSheetBackdrop: () => null,
    BottomSheetView: View,
    BottomSheetScrollView: ScrollView,
    BottomSheetTextInput: View,
    useBottomSheet: () => ({ close: () => {} }),
  };
});

const mockedRequest = jest.fn();
jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: (...args: unknown[]) => mockedRequest(...args) }),
}));
jest.mock('expo-secure-store');

jest.useFakeTimers({ now: new Date(2026, 8, 28, 12) });

const space: Space = {
  id: 1,
  name: 'Family budget',
  type: SpaceType.GROUP,
  currency: { id: 1, code: 'USD', name: 'US Dollar' },
  role: 'owner',
  member_count: 3,
  created_at: '2026-01-01T00:00:00.000Z',
};

const period = { time_zone: 'Europe/Berlin', start_date: '2026-09-01', end_date: '2026-09-30' };
const NO_LIMITS: GetLimitsResponse = { total: null, categories: [], over_allocation: null };
const limitView = (id: number, name: string, amount: string, spent: number): LimitView => ({
  id,
  name: null,
  amount,
  spent,
  in_percent: Math.round((spent / Number(amount)) * 100),
  categories: [{ id, name, icon: 'other', color: AppColor.SLATE }],
});

const answer = (limits: () => Promise<unknown>) =>
  mockedRequest.mockImplementation(({ url }: { url: string }) =>
    url.endsWith('/limits') ? limits() : Promise.resolve({ data: [] }),
  );

const renderLimits = () => {
  const store = createAppStore();
  withProfile(store);
  store.dispatch(spaceApi.util.upsertQueryEntries([{ endpointName: 'getSpaces', arg: undefined, value: [space] }]));
  store.dispatch(activateSpace(1));

  render(
    <Provider store={store}>
      {withSheetHost(
        withToasts(
          <NavigationContainer>
            <LimitsScreen />
          </NavigationContainer>,
        ),
      )}
    </Provider>,
  );
};

const settle = () => act(async () => jest.advanceTimersByTimeAsync(50));
const body = () => within(screen.getByTestId('limits-body'));

afterEach(() => mockedRequest.mockReset());

describe('LimitsScreen header', () => {
  it('keeps the current month and the days left above the limits that scroll under it', async () => {
    answer(() =>
      Promise.resolve({
        data: { ...NO_LIMITS, period, categories: [limitView(3, 'Grocery', '700.00', 640)] },
      }),
    );
    renderLimits();
    await settle();

    expect(screen.getByRole('header', { name: 'Limits' })).toBeTruthy();
    expect(screen.getByText('September 2026 · 3 days left')).toBeTruthy();
    expect(body().queryByRole('header', { name: 'Limits' })).toBeNull();
    expect(body().queryByText('September 2026 · 3 days left')).toBeNull();
    expect(body().getByText('Grocery')).toBeTruthy();
    expect(screen.queryByLabelText(/previous month|next month|^Period /i)).toBeNull();
  });

  it('keeps the header over the empty state and its two ways to start', async () => {
    answer(() => Promise.resolve({ data: { ...NO_LIMITS, period } }));
    renderLimits();
    await settle();

    expect(screen.getByRole('header', { name: 'Limits' })).toBeTruthy();
    expect(body().getByText('No limits yet')).toBeTruthy();
    expect(body().getByText('Set monthly total')).toBeTruthy();
    expect(body().getByText('Add category limit')).toBeTruthy();
  });

  it('keeps the header over a failed load and retries it', async () => {
    let fail = true;
    answer(() =>
      fail
        ? Promise.reject({ response: { status: 500, data: { statusCode: 500, message: 'boom' } } })
        : Promise.resolve({ data: { ...NO_LIMITS, period } }),
    );
    renderLimits();
    await settle();

    expect(screen.getByRole('header', { name: 'Limits' })).toBeTruthy();
    expect(body().getByText('Couldn’t load your limits. Nothing in your space changed.')).toBeTruthy();
    expect(body().UNSAFE_getByType(SectionError)).toBeTruthy();

    fail = false;
    fireEvent.press(body().getByText('Retry'));
    await settle();
    expect(body().getByText('No limits yet')).toBeTruthy();
  });
});

describe('LimitsScreen partial empty states', () => {
  const { colors } = colorThemes.light;
  const total: LimitView = { ...limitView(1, 'All', '2000.00', 500), categories: [] };
  type Node = { props: { style?: StyleProp<ViewStyle> }; parent: Node | null };
  const flatStyle = (node: Node): ViewStyle => StyleSheet.flatten(node.props.style) ?? {};
  const cardOf = (node: Node): Node => (flatStyle(node).borderStyle || !node.parent ? node : cardOf(node.parent));

  it('invites the first category limit on a dashed card with an outlined action under a monthly total', async () => {
    answer(() => Promise.resolve({ data: { ...NO_LIMITS, period, total } }));
    renderLimits();
    await settle();

    const action = body().getByRole('button', { name: 'Add first category limit' });
    expect(flatStyle(cardOf(body().getByText('No category limits yet')))).toMatchObject({ borderStyle: 'dashed' });
    expect(flatStyle(action)).toMatchObject({
      borderWidth: 1,
      borderColor: colors.hairline,
      backgroundColor: 'transparent',
    });
  });

  it('offers the monthly total when only category limits exist', async () => {
    answer(() =>
      Promise.resolve({ data: { ...NO_LIMITS, period, categories: [limitView(3, 'Grocery', '700.00', 640)] } }),
    );
    renderLimits();
    await settle();

    expect(body().getByText('No monthly total')).toBeTruthy();
    expect(body().getByText('Grocery')).toBeTruthy();

    const action = body().getByRole('button', { name: 'Set monthly total' });

    expect(flatStyle(action)).toMatchObject({ borderWidth: 1, backgroundColor: 'transparent' });

    expect(screen.queryByText('Monthly total')).toBeNull();

    fireEvent.press(action);
    await settle();

    expect(screen.getAllByText('Monthly total').length).toBeGreaterThan(0);
  });

  it('shows the total card instead once a monthly total exists', async () => {
    answer(() =>
      Promise.resolve({
        data: { ...NO_LIMITS, period, total, categories: [limitView(3, 'Grocery', '700.00', 640)] },
      }),
    );
    renderLimits();
    await settle();

    expect(body().queryByText('No monthly total')).toBeNull();
    expect(body().queryByText('No category limits yet')).toBeNull();
  });
});
