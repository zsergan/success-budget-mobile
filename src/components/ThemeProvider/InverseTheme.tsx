import type { ReactNode } from 'react';
import { useMemo } from 'react';

import useTheme from '@hooks/useTheme';
import { colorThemes } from '@shared/theme';

import { ThemeContext } from './ThemeProvider';

// Draws its children in the other scheme's colours, for content on a solid `text` fill (a selected chip's avatar).
const InverseTheme = ({ children }: { children: ReactNode }) => {
  const context = useTheme();
  const value = useMemo(() => {
    const scheme = context.scheme === 'dark' ? 'light' : 'dark';

    return { ...context, scheme, colorTheme: colorThemes[scheme] } as const;
  }, [context]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export default InverseTheme;
