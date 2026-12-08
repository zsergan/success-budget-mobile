import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, textRole } from '@shared/layout';
import theme from '@shared/theme';

// The glass header family's first row: a 44 pt row with the title, and a static context chip or the screen's action.
// Its text stops growing at the headings' cap, as the pinned header must not cover the screen.
const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    row: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 10,
    },
    title: {
      flexShrink: 0,
      marginRight: 'auto',
      fontFamily: theme.fonts.bold,
      ...textRole('titleMd', layout),
      letterSpacing: -0.5,
      color: colors.text,
    },
    context: {
      flexShrink: 1,
      minWidth: 0,
      minHeight: 28,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
      justifyContent: 'center',
      backgroundColor: glass.chip,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    contextText: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: capRole('titleMd', scaleFont(12.5, layout), layout),
      lineHeight: capRole('titleMd', scaleFont(theme.lineHeights.caption, layout), layout),
      color: colors.muted,
    },
  });

export default createStyles;
