import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { renderedContrast, renderWithTheme } from '@components/ThemeProvider/themeTestUtils';
import useTheme from '@hooks/useTheme';
import { colorThemes } from '@shared/theme';
import { AA_NORMAL } from '@shared/utils/contrast';

import ChoiceChip from './ChoiceChip';

let mockFontScale = 1;
jest.mock(
  '@hooks/useLayout',
  () => () => jest.requireActual('@shared/layout').getLayout({ width: 393, height: 852, fontScale: mockFontScale }),
);

afterEach(() => {
  mockFontScale = 1;
});

// The pill is the second host view above the label, after the column of its texts.
const pillStyle = (label: string) => {
  const views: ReactTestInstance[] = [];
  for (let node = screen.getByText(label).parent; node && views.length < 2; node = node.parent) {
    if (typeof node.type === 'string') views.push(node);
  }

  return StyleSheet.flatten(views[1].props.style);
};

describe('ChoiceChip', () => {
  // Reports the scheme it is drawn in, as an avatar would take its tones from it.
  const SchemeProbe = () => <View testID={`avatar-${useTheme().scheme}`} />;

  it('is a radio in a 44-pt target with its selected state', () => {
    const onPress = jest.fn();
    render(<ChoiceChip label="Month" isSelected onPress={onPress} />);

    const chip = screen.getByRole('radio', { name: 'Month' });
    expect(chip.props.accessibilityState).toMatchObject({ selected: true });
    expect(StyleSheet.flatten(chip.props.style).minHeight).toBe(44);

    fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes a button role for a chip that toggles instead of choosing', () => {
    render(<ChoiceChip label="Manual order" isSelected={false} onPress={jest.fn()} accessibilityRole="button" />);

    expect(screen.getByRole('button', { name: 'Manual order' })).toBeTruthy();
  });

  it('draws a 32-pt outlined pill, and a text-filled one when selected', () => {
    const { colors } = colorThemes.light;
    const { rerender } = render(<ChoiceChip label="Week" isSelected={false} onPress={jest.fn()} />);

    expect(pillStyle('Week')).toMatchObject({ minHeight: 32, borderWidth: 1, borderColor: colors.hairline });
    expect(pillStyle('Week').backgroundColor).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByText('Week').props.style).color).toBe(colors.muted);

    rerender(<ChoiceChip label="Week" isSelected onPress={jest.fn()} />);
    expect(pillStyle('Week')).toMatchObject({ backgroundColor: colors.text, borderColor: colors.text });
    expect(StyleSheet.flatten(screen.getByText('Week').props.style).color).toBe(colors.bg);
  });

  it('takes the glass tint and a text label in a glass header', () => {
    const { colors, glass } = colorThemes.light;
    render(<ChoiceChip label="Year" isSelected={false} onPress={jest.fn()} isOnGlass />);

    expect(pillStyle('Year').backgroundColor).toBe(glass.chip);
    expect(StyleSheet.flatten(screen.getByText('Year').props.style).color).toBe(colors.text);
  });

  it('grows to a 40-pt pill with an avatar and a second line, the avatar in the other scheme once selected', () => {
    const { rerender } = render(
      <ChoiceChip
        label="Lena"
        detail="Left the space"
        avatar={<SchemeProbe />}
        isSelected={false}
        onPress={jest.fn()}
      />,
    );
    expect(pillStyle('Lena').minHeight).toBe(40);
    expect(screen.getByTestId('avatar-light')).toBeTruthy();

    rerender(
      <ChoiceChip label="Lena" detail="Left the space" avatar={<SchemeProbe />} isSelected onPress={jest.fn()} />,
    );
    expect(screen.getByTestId('avatar-dark')).toBeTruthy();
  });

  it('grows with the text, up to the headings’ cap on glass, and not at all as a fixed-size chip', () => {
    mockFontScale = 2;
    const fontSize = (label: string) => StyleSheet.flatten(screen.getByText(label).props.style).fontSize;
    render(
      <>
        <ChoiceChip label="Week" isSelected={false} onPress={jest.fn()} />
        <ChoiceChip label="Month" isSelected={false} onPress={jest.fn()} isOnGlass />
        <ChoiceChip label="Most used" isSelected={false} onPress={jest.fn()} isOnGlass isFixedSize />
      </>,
    );

    expect(fontSize('Week')).toBe(12.5);
    expect(fontSize('Month') * 2).toBeCloseTo(12.5 * 1.6);
    expect(fontSize('Most used') * 2).toBeCloseTo(12.5);
  });

  it('is dimmed and does not respond when disabled', () => {
    const onPress = jest.fn();
    render(<ChoiceChip label="Custom" isSelected={false} onPress={onPress} disabled />);

    const chip = screen.getByRole('radio', { name: 'Custom' });
    fireEvent.press(chip);

    expect(onPress).not.toHaveBeenCalled();
    expect(StyleSheet.flatten(chip.props.style).opacity).toBe(0.4);
  });

  describe('keyboard focus', () => {
    const chipNamed = (label: string) => screen.getByRole('radio', { name: label });
    const ringStyle = () => StyleSheet.flatten(screen.getByTestId('focus-ring').props.style);

    it.each<[string, Partial<ComponentProps<typeof ChoiceChip>>]>([
      ['unselected', {}],
      ['selected', { isSelected: true }],
      ['glass', { isOnGlass: true }],
      ['fixed-size', { isOnGlass: true, isFixedSize: true }],
      ['avatar and detail', { avatar: <SchemeProbe />, detail: 'Left the space' }],
    ])('rings the %s chip just outside its pill and drops the ring on blur', (_, variant) => {
      const onPress = jest.fn();
      render(<ChoiceChip label="Lena" isSelected={false} onPress={onPress} {...variant} />);
      const before = [StyleSheet.flatten(chipNamed('Lena').props.style), pillStyle('Lena')];

      fireEvent(chipNamed('Lena'), 'focus');

      expect(ringStyle()).toMatchObject({ top: -5, right: -5, bottom: -5, left: -5, borderRadius: 1003 });
      expect(screen.getByTestId('focus-ring').props.pointerEvents).toBe('none');
      expect([StyleSheet.flatten(chipNamed('Lena').props.style), pillStyle('Lena')]).toEqual(before);
      expect(onPress).not.toHaveBeenCalled();
      expect(chipNamed('Lena').props.accessibilityState).toMatchObject({ selected: !!variant.isSelected });

      fireEvent(chipNamed('Lena'), 'blur');
      expect(screen.queryByTestId('focus-ring')).toBeNull();
    });

    it('keeps its size at accessibility text sizes', () => {
      mockFontScale = 2.35;
      render(<ChoiceChip label="Week" isSelected={false} onPress={jest.fn()} />);
      const before = pillStyle('Week');

      fireEvent(chipNamed('Week'), 'focus');

      expect(screen.getByTestId('focus-ring')).toBeTruthy();
      expect(pillStyle('Week')).toEqual(before);
    });

    it('takes no focus while disabled', () => {
      render(<ChoiceChip label="Custom" isSelected={false} onPress={jest.fn()} disabled />);

      expect(chipNamed('Custom').props.focusable).toBe(false);
      fireEvent(chipNamed('Custom'), 'focus');
      expect(screen.queryByTestId('focus-ring')).toBeNull();
    });
  });

  describe.each(['light', 'dark'] as const)('in the %s theme', (scheme) => {
    it.each([false, true])('rings a focused chip in the text colour (selected: %s)', async (isSelected) => {
      const { colors } = colorThemes[scheme];
      const { setTheme } = await renderWithTheme(
        <ChoiceChip label="Month" isSelected={isSelected} onPress={jest.fn()} />,
      );
      await setTheme(scheme);

      fireEvent(screen.getByRole('radio', { name: 'Month' }), 'focus');

      const [ring, gap] = screen.getByTestId('focus-ring').findAll((node) => typeof node.type === 'string');
      expect(StyleSheet.flatten(ring.props.style).borderColor).toBe(colors.text);
      expect(StyleSheet.flatten(gap.props.style).borderColor).toBe(colors.bg);
    });

    it.each([false, true])('keeps the label readable on the page (selected: %s)', async (isSelected) => {
      const { setTheme } = await renderWithTheme(
        <ChoiceChip label="By category" isSelected={isSelected} onPress={jest.fn()} />,
      );
      await setTheme(scheme);

      const { bg, surface, elevated } = colorThemes[scheme].colors;
      [bg, surface, elevated].forEach((page) =>
        expect(renderedContrast(screen.getByText('By category'), page)).toBeGreaterThanOrEqual(AA_NORMAL),
      );
    });
  });
});
