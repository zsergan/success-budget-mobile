import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { renderedContrast, renderWithTheme } from '@components/ThemeProvider/themeTestUtils';
import { colorThemes } from '@shared/theme';
import { AA_NORMAL } from '@shared/utils/contrast';

import SegmentedControl from './SegmentedControl';

let mockFontScale = 1;
jest.mock(
  '@hooks/useLayout',
  () => () => jest.requireActual('@shared/layout').getLayout({ width: 393, height: 852, fontScale: mockFontScale }),
);

afterEach(() => {
  mockFontScale = 1;
});

const OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

const segment = (name: string) => screen.getByRole('tab', { name });
const flat = (name: string) => StyleSheet.flatten(segment(name).props.style);

const trackOf = (name: string) => {
  let node = segment(name).parent;
  while (node && typeof node.type !== 'string') node = node.parent;

  return node!;
};
const trackStyle = () => StyleSheet.flatten(trackOf('Expense').props.style);

it('is a tab list with the chosen option selected', () => {
  render(<SegmentedControl options={OPTIONS} value="income" onChange={jest.fn()} accessibilityLabel="Type" />);

  expect(trackOf('Expense').props).toMatchObject({ accessibilityRole: 'tablist', accessibilityLabel: 'Type' });
  expect(segment('Income').props.accessibilityState).toMatchObject({ selected: true });
  expect(segment('Expense').props.accessibilityState).toMatchObject({ selected: false });
});

it('reports every press, the selected option too, and leaves the selection to its owner', () => {
  const onChange = jest.fn();
  render(<SegmentedControl options={OPTIONS} value="expense" onChange={onChange} />);

  fireEvent.press(segment('Income'));
  fireEvent.press(segment('Expense'));

  expect(onChange.mock.calls).toEqual([['income'], ['expense']]);
  expect(segment('Expense').props.accessibilityState).toMatchObject({ selected: true });
});

it('draws a regular 40-pt track and a compact 32-pt one', () => {
  const { rerender } = render(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />);
  const regular = trackStyle();
  expect(regular).toMatchObject({ padding: 4, borderRadius: 14 });
  expect(flat('Expense')).toMatchObject({ minHeight: 32, borderRadius: 11 });

  rerender(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} size="compact" />);
  const compact = trackStyle();
  expect(compact).toMatchObject({ padding: 3, borderRadius: 11 });
  expect(flat('Expense')).toMatchObject({ minHeight: 26, borderRadius: 8 });
});

it('keeps the selected label neutral and colours only its icon', () => {
  const { colors } = colorThemes.light;
  render(
    <SegmentedControl
      options={[
        { value: 'expense', label: 'Expense', icon: 'expense', iconColor: colors.danger },
        { value: 'income', label: 'Income', icon: 'income', iconColor: colors.ok },
      ]}
      value="expense"
      onChange={jest.fn()}
    />,
  );

  expect(StyleSheet.flatten(screen.getByText('Expense').props.style).color).toBe(colors.text);
  expect(StyleSheet.flatten(screen.getByText('Income').props.style).color).toBe(colors.muted);
});

it('shows a count beside the label', () => {
  render(
    <SegmentedControl
      options={[
        { value: 'expenses', label: 'Expenses', count: 12 },
        { value: 'archived', label: 'Archived', count: 0 },
      ]}
      value="expenses"
      onChange={jest.fn()}
    />,
  );

  expect(screen.getByText('12')).toBeTruthy();
  expect(screen.getByText('0')).toBeTruthy();
});

it('dims and disables every option when disabled', () => {
  const onChange = jest.fn();
  render(<SegmentedControl options={OPTIONS} value="expense" onChange={onChange} disabled />);

  fireEvent.press(segment('Income'));

  expect(onChange).not.toHaveBeenCalled();
  expect(trackStyle().opacity).toBe(0.4);
  expect(segment('Income').props.accessibilityState).toMatchObject({ disabled: true });
});

it('stacks the options at accessibility text sizes instead of breaking their words', () => {
  mockFontScale = 1;
  const { rerender } = render(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />);
  expect(trackStyle().flexDirection).toBe('row');

  mockFontScale = 2.35;
  rerender(<SegmentedControl options={OPTIONS} value="income" onChange={jest.fn()} />);
  expect(trackStyle().flexDirection).toBe('column');
});

describe('keyboard focus', () => {
  const ringIn = (name: string) => within(segment(name)).queryByTestId('focus-ring');

  it('rings the focused option alone and follows focus between options', () => {
    render(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />);
    expect(screen.queryByTestId('focus-ring')).toBeNull();

    fireEvent(segment('Expense'), 'focus');
    expect(ringIn('Expense')).toBeTruthy();
    expect(ringIn('Income')).toBeNull();

    // The next option may take focus before the previous one reports its blur.
    fireEvent(segment('Income'), 'focus');
    fireEvent(segment('Expense'), 'blur');
    expect(ringIn('Income')).toBeTruthy();
    expect(ringIn('Expense')).toBeNull();

    fireEvent(segment('Income'), 'blur');
    expect(screen.queryByTestId('focus-ring')).toBeNull();
  });

  it('changes neither the selection nor the layout on focus', () => {
    const onChange = jest.fn();
    render(<SegmentedControl options={OPTIONS} value="expense" onChange={onChange} />);
    const before = [trackStyle(), flat('Expense'), flat('Income')];

    fireEvent(segment('Income'), 'focus');

    expect(onChange).not.toHaveBeenCalled();
    expect(segment('Expense').props.accessibilityState).toMatchObject({ selected: true });
    expect([trackStyle(), flat('Expense'), flat('Income')]).toEqual(before);
  });

  it('follows the thumb’s corners at either size', () => {
    const { rerender } = render(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />);
    fireEvent(segment('Expense'), 'focus');
    expect(StyleSheet.flatten(ringIn('Expense')!.props.style)).toMatchObject({ top: -4, borderRadius: 15 });

    rerender(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} size="compact" />);
    expect(StyleSheet.flatten(ringIn('Expense')!.props.style)).toMatchObject({ top: -4, borderRadius: 12 });
  });

  it('keeps stacked options in place at accessibility text sizes', () => {
    mockFontScale = 2.35;
    render(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />);
    const before = flat('Income');

    fireEvent(segment('Income'), 'focus');

    expect(trackStyle().flexDirection).toBe('column');
    expect(ringIn('Income')).toBeTruthy();
    expect(flat('Income')).toEqual(before);
  });

  it('takes no focus while disabled', () => {
    render(<SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} disabled />);

    expect(segment('Income').props.focusable).toBe(false);
    fireEvent(segment('Income'), 'focus');
    expect(screen.queryByTestId('focus-ring')).toBeNull();
  });
});

describe.each(['light', 'dark'] as const)('in the %s theme', (scheme) => {
  it('keeps both labels readable on the track and the thumb', async () => {
    const { setTheme } = await renderWithTheme(
      <SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />,
    );
    await setTheme(scheme);

    const page = colorThemes[scheme].colors.bg;
    expect(renderedContrast(screen.getByText('Expense'), page)).toBeGreaterThanOrEqual(AA_NORMAL);
    expect(renderedContrast(screen.getByText('Income'), page)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('rings a focused option in the text colour past a page-background gap', async () => {
    const { colors } = colorThemes[scheme];
    const { setTheme } = await renderWithTheme(
      <SegmentedControl options={OPTIONS} value="expense" onChange={jest.fn()} />,
    );
    await setTheme(scheme);

    fireEvent(segment('Expense'), 'focus');

    const [ring, gap] = screen.getByTestId('focus-ring').findAll((node) => typeof node.type === 'string');
    expect(StyleSheet.flatten(ring.props.style).borderColor).toBe(colors.text);
    expect(StyleSheet.flatten(gap.props.style).borderColor).toBe(colors.bg);
  });
});
