import type { ReactElement } from 'react';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { act, render } from '@testing-library/react-native';

import useTheme from '@hooks/useTheme';
import { contrastRatio, overlay } from '@shared/utils/contrast';

import type { ThemePreference } from './themePreference';
import ThemeProvider from './ThemeProvider';

// Test-only: renders under a real ThemeProvider and switches the theme the way Settings does.
export const renderWithTheme = async (ui: ReactElement) => {
  let setPreference: (next: ThemePreference) => void = () => {};

  const Controller = () => {
    const { setPreference: set } = useTheme();

    useEffect(() => {
      setPreference = set;
    });

    return null;
  };

  const result = render(
    <ThemeProvider>
      <Controller />
      {ui}
    </ThemeProvider>,
  );
  // Lets the stored-preference read settle.
  await act(async () => {});

  return { ...result, setTheme: (next: ThemePreference) => act(async () => setPreference(next)) };
};

// Test-only: the contrast of a rendered text with what is drawn under it, its ancestors' fills painted over `page`.
export const renderedContrast = (text: ReactTestInstance, page: string) => {
  const fills: string[] = [];
  for (let node: ReactTestInstance | null = text; node; node = node.parent) {
    const fill = typeof node.type === 'string' ? StyleSheet.flatten(node.props.style)?.backgroundColor : undefined;
    if (typeof fill === 'string') fills.unshift(fill);
  }

  return contrastRatio(String(StyleSheet.flatten(text.props.style).color), overlay(page, ...fills));
};
