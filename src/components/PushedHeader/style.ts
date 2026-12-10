import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace, textRole } from '@shared/layout';
import theme from '@shared/theme';

// Foundation → Pushed screen header: the 44-pt row sits 5 pt below the status bar and 5 pt above the material's edge
// (GlassHeader already leaves 2 above).
const ROW_TOP = 3;
const ROW_BOTTOM = 5;
export const ROW_HEIGHT = 44;
export const ESTIMATED_ROWS = ROW_TOP + ROW_HEIGHT + ROW_BOTTOM;

// The Back tile is 34 pt; the slop makes its target 44 × 44 without moving the title.
export const BACK_HIT_SLOP = { top: 5, bottom: 5, left: 5, right: 5 };

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    rows: {
      paddingBottom: ROW_BOTTOM,
    },
    row: {
      minHeight: ROW_HEIGHT,
      marginTop: ROW_TOP,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(12, layout),
    },
    title: {
      flex: 1,
      minWidth: 0,
      fontFamily: theme.fonts.semiBold,
      ...textRole('titleSm', layout),
      letterSpacing: theme.letterSpacing.titleSm,
      color: colors.text,
    },
    trailing: {
      flexShrink: 0,
    },
  });

export default createStyles;
