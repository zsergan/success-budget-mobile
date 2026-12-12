import { Provider } from 'react-redux';
import * as ReactNative from 'react-native';
import { StyleSheet } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';

import { mapTransaction } from '@api/models';
import { baseApi } from '@redux/api/baseApi';
import { createAppStore } from '@redux/Store';
import { transactionDto } from '@redux/state/transaction/fixtures';
import { deleteStarted } from '@redux/state/transactionFlow/slice';
import { withProfile } from '@redux/state/profile/fixtures';
import { spaceApi } from '@redux/state/space/api';
import { activateSpace } from '@redux/state/space/thunks';
import Icon from '@components/Icon/Icon';
import { AppColor, SpaceType, TransactionKind, TransactionType } from '@shared/enums';
import { colorThemes } from '@shared/theme';
import { calendarYear, deviceToday, shiftDays } from '@shared/utils';
import TransactionCard from './TransactionCard';

jest.mock('@api/instance', () => ({
  ApiClient: () => ({}),
  createHttpClient: () => ({ request: jest.fn(() => new Promise(() => {})) }),
}));
jest.mock('expo-secure-store');
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
// Native swipe animations do not run in Jest; expose the opened row's actions.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return React.forwardRef(function OpenSwipeable(
    {
      children,
      renderRightActions,
      containerStyle,
    }: { children: React.ReactNode; renderRightActions: () => React.ReactNode; containerStyle?: unknown },
    ref: React.ForwardedRef<unknown>,
  ) {
    React.useImperativeHandle(ref, () => ({ close: jest.fn() }));
    return React.createElement(View, { style: containerStyle, testID: 'swipe-clip' }, children, renderRightActions());
  });
});

// Unmounting leaves each store's cache-removal and subscription-sync timers running past the test; the reset
// clears the first, and fake timers keep the sync one, which the reset leaves, from outliving the test.
jest.useFakeTimers();

const stores: ReturnType<typeof createAppStore>[] = [];

afterEach(() => {
  cleanup();
  stores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  jest.clearAllTimers();
});

const renderCard = (
  overrides = {},
  spaceType?: SpaceType,
  {
    showsDay = false,
    isAmountHidden = false,
    layout = 'list',
    edges,
  }: {
    showsDay?: boolean;
    isAmountHidden?: boolean;
    layout?: 'list' | 'overview';
    edges?: { top: boolean; bottom: boolean };
  } = {},
) => {
  const store = createAppStore();
  stores.push(store);
  if (spaceType) {
    withProfile(store, 7);
    store.dispatch(
      spaceApi.util.upsertQueryEntries([
        {
          endpointName: 'getSpaces',
          arg: undefined,
          value: [
            {
              id: 1,
              name: 'Space',
              type: spaceType,
              currency: { id: 1, code: 'USD', name: 'US Dollar' },
              role: 'owner',
              member_count: 1,
              created_at: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
      ]),
    );
    store.dispatch(activateSpace(1));
  }
  const transaction = mapTransaction(transactionDto({ amount: '12.00', ...overrides }));
  const onPress = jest.fn();
  const onDelete = jest.fn();

  render(
    <Provider store={store}>
      <TransactionCard
        transaction={transaction}
        currencyCode="USD"
        isAmountHidden={isAmountHidden}
        layout={layout}
        edges={edges}
        showsDay={showsDay}
        onPress={onPress}
        onDelete={onDelete}
      />
    </Provider>,
  );

  return { store, transaction, onPress, onDelete };
};

describe('TransactionCard', () => {
  it('offers Delete under the row and hands over the record', () => {
    const { transaction, onDelete } = renderCard();

    fireEvent.press(screen.getByLabelText('Delete'));

    expect(onDelete).toHaveBeenCalledWith(transaction, expect.any(Function));
  });

  it('cannot be opened while its delete waits for the server', () => {
    const { store, onPress } = renderCard();

    act(() => {
      store.dispatch(deleteStarted({ transactionId: 'tx-1' }));
    });
    fireEvent.press(screen.getByText('Food'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.queryByText('−$12.00')).toBeNull();
  });

  it.each([
    ['visible', false, '−$1\u00a0900.00'],
    ['hidden', true, '−••••'],
  ])('keeps a %s amount on one line under large text', (_name, isAmountHidden, text) => {
    renderCard({ amount: '1900.00' }, undefined, { isAmountHidden });

    // The default matcher folds a non-breaking space into an ordinary one; the rendered text must not.
    expect(screen.getByText(text).props.children).toBe(text);
  });

  it('shows an initial balance neutrally, without a sign or Delete', () => {
    renderCard({ kind: TransactionKind.INITIAL_BALANCE, transaction_type: TransactionType.INCOME });

    expect(screen.getByText('$12.00')).toBeTruthy();
    expect(screen.queryByLabelText('Delete')).toBeNull();
  });

  it('shows the description and assignment as separate parts, with no time', () => {
    renderCard({ description: 'Dinner with Anna', date: '2026-01-05' });

    expect(screen.getByText('Dinner with Anna')).toBeTruthy();
    expect(screen.getByText('Zakhar')).toBeTruthy();
    expect(screen.queryByText(/\d:\d\d/)).toBeNull();
  });

  const today = deviceToday();
  const lastYear = `${calendarYear(today) - 1}-03-04`;
  it.each([
    ['today', today, ' · Today'],
    ['yesterday', shiftDays(today, -1), ' · Yesterday'],
    ['last year', lastYear, ` · Mar 4, ${calendarYear(today) - 1}`],
  ])('names the row’s stored date where asked to: %s', (_name, date, text) => {
    renderCard({ description: null, date }, undefined, { showsDay: true });

    expect(screen.getByText(text)).toBeTruthy();
  });

  it('leaves the date to the day header in a history', () => {
    renderCard({ description: null, date: deviceToday() });

    expect(screen.queryByText(/Today/)).toBeNull();
  });

  it('drops the second line when it has nothing to say', () => {
    renderCard({ description: null, date: deviceToday() }, SpaceType.PERSONAL);

    expect(screen.queryByText(' · ')).toBeNull();
    expect(screen.queryByText('You')).toBeNull();
  });

  it('starts the second line with the assignment when there is no description', () => {
    renderCard({ description: null });

    expect(screen.getAllByText('Food')).toHaveLength(1);
    expect(screen.queryByText(' · ')).toBeNull();
    expect(screen.getByText('Zakhar')).toBeTruthy();
  });

  it.each([
    ['Whole space', { kind: 'space', user_id: null, name: null, status: null }],
    ['No member assigned', { kind: 'unassigned', user_id: null, name: null, status: null }],
    ['Lena · Former member', { kind: 'member', user_id: 31, name: 'Lena', status: 'former_member' }],
    ['Deleted member', { kind: 'member', user_id: null, name: null, status: 'deleted' }],
  ])('names the assignment %s', (label, assignment) => {
    renderCard({ assignment });

    expect(screen.getByText(label)).toBeTruthy();
  });

  it('leaves the ordinary You unsaid in a personal space, and names everything else', () => {
    renderCard({ description: 'Market', date: '2026-01-05' }, SpaceType.PERSONAL);

    expect(screen.queryByText('You')).toBeNull();
    expect(screen.getByText('Market')).toBeTruthy();
    expect(screen.queryByText(' · ')).toBeNull();
  });

  it('names the whole space in a personal space, and the user as You in a shared one', () => {
    renderCard({ assignment: { kind: 'space', user_id: null, name: null, status: null } }, SpaceType.PERSONAL);
    expect(screen.getByText('Whole space')).toBeTruthy();

    screen.unmount();
    renderCard({}, SpaceType.GROUP);
    expect(screen.getByText('You')).toBeTruthy();
  });

  it('marks a record moved from wallets, and a starting balance as archived without an assignee', () => {
    renderCard({ author: { user_id: 7, name: 'Zakhar', status: 'member', source: 'imported' } });
    expect(screen.getByText('Imported')).toBeTruthy();

    screen.unmount();
    renderCard({ kind: TransactionKind.INITIAL_BALANCE, transaction_type: TransactionType.INCOME, description: null });
    expect(screen.getByText('Archived')).toBeTruthy();
    expect(screen.queryByText('Zakhar')).toBeNull();
  });
});

describe('TransactionCard overview layout', () => {
  afterEach(() => jest.restoreAllMocks());

  // The nearest host view around a text: the meta line, or the amount's own column.
  const boxOf = (text: string) => {
    let node: ReactTestInstance | null = screen.getByText(text).parent;
    while (node && typeof node.type !== 'string') node = node.parent;
    return node!;
  };

  it('puts the day under the amount, outside the meta line, with a true minus', () => {
    const today = deviceToday();
    renderCard({ description: 'Market', date: today, amount: '1900.00' }, undefined, { layout: 'overview' });

    expect(within(boxOf('Today')).getByText('−$1\u00a0900.00')).toBeTruthy();
    expect(within(boxOf('Today')).queryByText('Food')).toBeNull();
    expect(within(boxOf('Market')).queryByText('Today')).toBeNull();
    expect(screen.queryByText(/· Today/)).toBeNull();
    expect(screen.getByText('Zakhar')).toBeTruthy();
  });

  it('names an older day with its weekday', () => {
    renderCard({ date: shiftDays(deviceToday(), -3) }, undefined, { layout: 'overview' });

    expect(screen.getByText(/^[A-Z][a-z]{2}, /)).toBeTruthy();
  });

  it.each([
    ['income', { transaction_type: TransactionType.INCOME }, false, '$12.00'],
    ['hidden income', { transaction_type: TransactionType.INCOME }, true, '$••••'],
    ['hidden expense', {}, true, '−$••••'],
    [
      'starting balance',
      { kind: TransactionKind.INITIAL_BALANCE, transaction_type: TransactionType.INCOME },
      false,
      '$12.00',
    ],
  ])('signs a %s as drawn', (_name, overrides, isAmountHidden, text) => {
    renderCard(overrides, undefined, { layout: 'overview', isAmountHidden });

    expect(screen.getByText(text)).toBeTruthy();
  });

  it('draws the category icon in a circle, where a list keeps its rounded square', () => {
    const iconBoxRadius = () => StyleSheet.flatten(screen.UNSAFE_getAllByType(Icon)[0].parent!.parent!.props.style);

    renderCard({}, undefined, { layout: 'overview' });
    expect(iconBoxRadius()).toMatchObject({ width: 40, borderRadius: 20 });

    screen.unmount();
    renderCard();
    expect(iconBoxRadius()).toMatchObject({ width: 40, borderRadius: 12 });
  });

  it('moves the amount and its day under the name together under large text, and lets a tag wrap', () => {
    jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue({ width: 375, height: 667, scale: 2, fontScale: 2 });
    renderCard(
      { date: deviceToday(), author: { user_id: 7, name: 'Zakhar', status: 'member', source: 'imported' } },
      undefined,
      {
        layout: 'overview',
      },
    );

    expect(StyleSheet.flatten(boxOf('Today').props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
    expect(within(boxOf('Today')).getByText('−$12.00')).toBeTruthy();
    expect(within(boxOf('Zakhar')).queryByText('Today')).toBeNull();
    expect(StyleSheet.flatten(boxOf('Imported').props.style)).toMatchObject({ flexWrap: 'wrap' });
  });

  it('leaves a list row as it was: day in the meta line, minus sign', () => {
    renderCard({ description: null, date: deviceToday() }, undefined, { showsDay: true });

    expect(screen.getByText(' · Today')).toBeTruthy();
    expect(screen.getByText('−$12.00')).toBeTruthy();
  });
});

describe('TransactionCard in a day card', () => {
  const { colors } = colorThemes.light;
  // The host view around the swipeable: the row's part of its card.
  const segment = () => {
    let node = screen.getByTestId('swipe-clip').parent;
    while (node && (typeof node.type !== 'string' || node.props.testID === 'swipe-clip')) node = node.parent;
    return StyleSheet.flatten(node!.props.style);
  };
  const clip = () => StyleSheet.flatten(screen.getByTestId('swipe-clip').props.style);
  const separators = () =>
    screen.UNSAFE_getAllByType(ReactNative.View).filter((view) => {
      const style = StyleSheet.flatten(view.props.style);
      return style?.height === 1 && style.backgroundColor === colors.hairline;
    });

  it('opens the card at the day’s first row, with a separator to the row below', () => {
    renderCard({}, undefined, { edges: { top: true, bottom: false } });

    expect(segment()).toMatchObject({
      backgroundColor: colors.surface,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderTopWidth: 1,
      borderTopLeftRadius: 20,
      borderColor: colors.hairline,
    });
    expect(segment().borderBottomWidth).toBeUndefined();
    expect(separators()).toHaveLength(1);
  });

  it('closes the card at the day’s last row, with no separator after it', () => {
    renderCard({}, undefined, { edges: { top: false, bottom: true } });

    expect(segment()).toMatchObject({ borderBottomWidth: 1, borderBottomRightRadius: 20 });
    expect(segment().borderTopWidth).toBeUndefined();
    expect(separators()).toHaveLength(0);
  });

  it('keeps a swiped row and its Delete inside the card’s border and corners', () => {
    renderCard({}, undefined, { edges: { top: true, bottom: true } });

    expect(clip()).toMatchObject({ overflow: 'hidden', borderTopLeftRadius: 19, borderBottomRightRadius: 19 });
    expect(within(screen.getByTestId('swipe-clip')).getByLabelText('Delete')).toBeTruthy();
  });

  it('drops a tag below a large name rather than break the name', () => {
    jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue({ width: 375, height: 667, scale: 2, fontScale: 2 });
    renderCard({ author: { user_id: 7, name: 'Zakhar', status: 'member', source: 'imported' } });

    let row = screen.getByText('Imported').parent;
    while (row && typeof row.type !== 'string') row = row.parent;
    expect(StyleSheet.flatten(row!.props.style)).toMatchObject({ flexWrap: 'wrap' });
    jest.restoreAllMocks();
  });

  it('draws the amount in bold, a starting balance’s muted', () => {
    renderCard();
    expect(StyleSheet.flatten(screen.getByText('−$12.00').props.style)).toMatchObject({ color: colors.text });

    screen.unmount();
    renderCard({ kind: TransactionKind.INITIAL_BALANCE, transaction_type: TransactionType.INCOME });
    expect(StyleSheet.flatten(screen.getByText('$12.00').props.style)).toMatchObject({ color: colors.muted });
  });
});

describe('TransactionCard category colour', () => {
  const glyphColor = () => screen.UNSAFE_getAllByType(Icon)[0].props.color;

  it('draws the glyph in its category’s preset colour', () => {
    renderCard({ category: { ...transactionDto().category, color: AppColor.CLAY } });

    expect(glyphColor()).toBe(colorThemes.light.categories[AppColor.CLAY].stroke);
  });

  it('draws the glyph in its category’s custom colour', () => {
    renderCard({ category: { ...transactionDto().category, color: '#0F8F8A' } });

    expect(glyphColor()).toBe('rgb(15,143,138)');
  });

  it('keeps a starting balance neutral', () => {
    renderCard({
      kind: TransactionKind.INITIAL_BALANCE,
      transaction_type: TransactionType.INCOME,
      category: { ...transactionDto().category, color: AppColor.CLAY },
    });

    expect(glyphColor()).toBe(colorThemes.light.colors.text);
  });
});
