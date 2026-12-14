import { StyleSheet, View } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { renderWithTheme } from '@components/ThemeProvider/themeTestUtils';
import useTheme from '@hooks/useTheme';
import { colorThemes } from '@shared/theme';
import { AA_NORMAL, contrastRatio } from '@shared/utils/contrast';

import FilterChip from './FilterChip';

// The fill is drawn behind the chip's actions, as their sibling.
const fillOf = (label: string) => {
  let chip = screen.getByRole('button', { name: `${label}. Change filter` }).parent;
  while (chip && typeof chip.type !== 'string') chip = chip.parent;
  const [fill] = chip!.findAll((node) => typeof node.type === 'string' && node.props.pointerEvents === 'none');

  return StyleSheet.flatten(fill.props.style);
};

const labelColor = (label: string) => String(StyleSheet.flatten(screen.getByText(label).props.style).color);

describe('FilterChip', () => {
  const SchemeProbe = () => <View testID={`avatar-${useTheme().scheme}`} />;

  it('opens its choices with a chevron while it filters nothing', () => {
    const { colors } = colorThemes.light;
    const onPress = jest.fn();
    render(
      <FilterChip label="All types" isActive={false} onPress={onPress} accessibilityLabel="All types. Change filter" />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'All types. Change filter' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(fillOf('All types')).toMatchObject({ top: 6, bottom: 6, backgroundColor: colors.track });
    expect(labelColor('All types')).toBe(colors.text);
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  it('takes the glass tint in a glass header', () => {
    render(
      <FilterChip
        label="All types"
        isActive={false}
        onPress={jest.fn()}
        accessibilityLabel="All types. Change filter"
        isOnGlass
      />,
    );

    expect(fillOf('All types').backgroundColor).toBe(colorThemes.light.glass.chip);
  });

  it('is a solid text fill with × once active, and × clears it', () => {
    const { colors } = colorThemes.light;
    const onClear = jest.fn();
    render(
      <FilterChip
        label="Income"
        isActive
        onPress={jest.fn()}
        accessibilityLabel="Income. Change filter"
        onClear={onClear}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Remove the Income filter' }));

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(fillOf('Income').backgroundColor).toBe(colors.text);
    expect(labelColor('Income')).toBe(colors.bg);
  });

  it('rings its fill in the text colour and reads as expanded while its menu is open', () => {
    const { colors } = colorThemes.light;
    const chip = (isOpen: boolean) => (
      <FilterChip
        label="Most used"
        isActive={false}
        onPress={jest.fn()}
        accessibilityLabel="Most used. Change filter"
        isOpen={isOpen}
      />
    );
    const { rerender } = render(chip(false));
    const button = () => screen.getByRole('button', { name: 'Most used. Change filter' });

    expect(button().props.accessibilityState).toEqual({ expanded: false });
    expect(fillOf('Most used').borderWidth).toBeUndefined();

    rerender(chip(true));

    expect(button().props.accessibilityState).toEqual({ expanded: true });
    expect(fillOf('Most used')).toMatchObject({ borderWidth: 1.5, borderColor: colors.text });
  });

  it('shows how many filters it holds in a badge of the opposite colours, from one', () => {
    const { colors } = colorThemes.light;
    const chip = (count: number) => (
      <FilterChip
        label="Filters"
        icon="filter"
        count={count}
        isActive={count > 0}
        onPress={jest.fn()}
        accessibilityLabel="Filters. Change filter"
      />
    );
    const { rerender } = render(chip(0));

    expect(screen.queryByTestId('filter-chip-count')).toBeNull();

    rerender(chip(2));

    const badge = screen.getByTestId('filter-chip-count');
    expect(within(badge).getByText('2')).toBeTruthy();
    expect(StyleSheet.flatten(badge.props.style).backgroundColor).toBe(colors.bg);
    expect(labelColor('2')).toBe(colors.text);
    expect(fillOf('Filters').backgroundColor).toBe(colors.text);
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  it('keeps the chevron on an active filter that cannot be cleared here', () => {
    render(
      <FilterChip label="March 2026" isActive onPress={jest.fn()} accessibilityLabel="March 2026. Change filter" />,
    );

    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  it('draws its avatar in the other scheme once active', () => {
    const { rerender } = render(
      <FilterChip
        label="Lena"
        isActive={false}
        onPress={jest.fn()}
        accessibilityLabel="Lena. Change filter"
        leading={<SchemeProbe />}
      />,
    );
    expect(screen.getByTestId('avatar-light')).toBeTruthy();

    rerender(
      <FilterChip
        label="Lena"
        isActive
        onPress={jest.fn()}
        accessibilityLabel="Lena. Change filter"
        leading={<SchemeProbe />}
      />,
    );
    expect(screen.getByTestId('avatar-dark')).toBeTruthy();
  });

  describe('keyboard focus', () => {
    const body = () => screen.getByRole('button', { name: 'Income. Change filter' });
    const clear = () => screen.getByRole('button', { name: 'Remove the Income filter' });
    const rings = () => screen.queryAllByTestId('focus-ring');
    const ringStyle = () => StyleSheet.flatten(screen.getByTestId('focus-ring').props.style);

    const renderActive = (onPress = jest.fn(), onClear = jest.fn()) =>
      render(
        <FilterChip
          label="Income"
          isActive
          onPress={onPress}
          accessibilityLabel="Income. Change filter"
          onClear={onClear}
        />,
      );

    it('rings the whole pill while the chip itself has focus', () => {
      const onPress = jest.fn();
      render(<FilterChip label="All types" isActive={false} onPress={onPress} accessibilityLabel="All types" />);
      const chip = screen.getByRole('button', { name: 'All types' });
      const before = StyleSheet.flatten(chip.props.style);

      fireEvent(chip, 'focus');

      expect(ringStyle()).toMatchObject({ top: 2, right: -4, bottom: 2, left: -4 });
      expect(screen.getByTestId('focus-ring').props.pointerEvents).toBe('none');
      expect(StyleSheet.flatten(chip.props.style)).toEqual(before);
      expect(onPress).not.toHaveBeenCalled();

      fireEvent(chip, 'blur');
      expect(rings()).toHaveLength(0);
    });

    it('tells the active chip’s two actions apart as focus moves between them', () => {
      const onPress = jest.fn();
      const onClear = jest.fn();
      renderActive(onPress, onClear);
      const clearStyle = StyleSheet.flatten(clear().props.style);

      fireEvent(body(), 'focus');
      expect(rings()).toHaveLength(1);
      expect(within(clear()).queryByTestId('focus-ring')).toBeNull();
      expect(ringStyle()).toMatchObject({ top: 2, right: -4, bottom: 2, left: -4 });

      fireEvent(clear(), 'focus');
      fireEvent(body(), 'blur');
      expect(rings()).toHaveLength(1);
      // A pill-high circle around the ×, inside the action's own 44-pt target.
      expect(StyleSheet.flatten(within(clear()).getByTestId('focus-ring').props.style)).toMatchObject({
        top: 2,
        right: 0,
        bottom: 2,
        left: 4,
      });
      expect(StyleSheet.flatten(clear().props.style)).toEqual(clearStyle);

      fireEvent(clear(), 'blur');
      expect(rings()).toHaveLength(0);
      expect(onPress).not.toHaveBeenCalled();
      expect(onClear).not.toHaveBeenCalled();
      expect(fillOf('Income').backgroundColor).toBe(colorThemes.light.colors.text);
    });

    it('still opens and clears from a focused action', () => {
      const onPress = jest.fn();
      const onClear = jest.fn();
      renderActive(onPress, onClear);

      fireEvent(body(), 'focus');
      fireEvent.press(body());
      fireEvent(clear(), 'focus');
      fireEvent.press(clear());

      expect(onPress).toHaveBeenCalledTimes(1);
      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it.each(['light', 'dark'] as const)(
      'rings in the text colour past a page-background gap in the %s theme',
      async (scheme) => {
        const { colors } = colorThemes[scheme];
        const { setTheme } = await renderWithTheme(
          <FilterChip
            label="Income"
            isActive
            onPress={jest.fn()}
            accessibilityLabel="Income. Change filter"
            onClear={jest.fn()}
          />,
        );
        await setTheme(scheme);

        fireEvent(clear(), 'focus');

        const [ring, gap] = screen.getByTestId('focus-ring').findAll((node) => typeof node.type === 'string');
        expect(StyleSheet.flatten(ring.props.style).borderColor).toBe(colors.text);
        expect(StyleSheet.flatten(gap.props.style).borderColor).toBe(colors.bg);
      },
    );
  });

  it.each(['light', 'dark'] as const)(
    'keeps default and active labels readable on their fills in the %s theme',
    async (scheme) => {
      const { setTheme } = await renderWithTheme(
        <>
          <FilterChip
            label="All types"
            isActive={false}
            onPress={jest.fn()}
            accessibilityLabel="All types. Change filter"
          />
          <FilterChip label="Income" isActive onPress={jest.fn()} accessibilityLabel="Income. Change filter" />
        </>,
      );
      await setTheme(scheme);

      ['All types', 'Income'].forEach((label) =>
        expect(contrastRatio(labelColor(label), String(fillOf(label).backgroundColor))).toBeGreaterThanOrEqual(
          AA_NORMAL,
        ),
      );
    },
  );
});
