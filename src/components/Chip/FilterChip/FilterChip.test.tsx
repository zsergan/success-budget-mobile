import { StyleSheet, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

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
