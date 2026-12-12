import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@components/ThemeProvider/themeTestUtils';
import { colorThemes } from '@shared/theme';

import FocusRing from './FocusRing';

const ring = () => screen.getByTestId('focus-ring');
const ringStyle = () => StyleSheet.flatten(ring().props.style);

describe('FocusRing', () => {
  it('sits 4 pt outside the element it surrounds and lets touches through', () => {
    render(<FocusRing radius={11} />);

    expect(ring().props.pointerEvents).toBe('none');
    expect(ringStyle()).toMatchObject({
      position: 'absolute',
      top: -4,
      right: -4,
      bottom: -4,
      left: -4,
      borderWidth: 2,
      borderRadius: 15,
    });
  });

  it('reaches past the parent’s border and around an element inset in its parent', () => {
    const { rerender } = render(<FocusRing radius={16} inset={-1} />);
    expect(ringStyle()).toMatchObject({ top: -5, right: -5, bottom: -5, left: -5 });

    rerender(<FocusRing radius={16} inset={{ top: 6, right: 0, bottom: 6, left: 8 }} />);
    expect(ringStyle()).toMatchObject({ top: 2, right: -4, bottom: 2, left: 4 });
  });

  it.each(['light', 'dark'] as const)('is a text ring past a page-background gap in the %s theme', async (scheme) => {
    const { colors } = colorThemes[scheme];
    const { setTheme } = await renderWithTheme(<FocusRing radius={11} />);
    await setTheme(scheme);

    const gap = StyleSheet.flatten(
      screen.getByTestId('focus-ring').findAll((node) => typeof node.type === 'string')[1].props.style,
    );
    expect(ringStyle().borderColor).toBe(colors.text);
    expect(gap).toMatchObject({ borderWidth: 2, borderColor: colors.bg, borderRadius: 13 });
  });
});
