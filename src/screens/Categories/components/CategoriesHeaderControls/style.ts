import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, fitHeight, scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

// Categories.dc.html → 1: search 8 pt under the row, the result line 10 pt under search, the segments 12 pt under
// either, and 12 pt of glass under the segments (the pushed header's own 5 included).
const SEARCH_TOP = 8;
const SEGMENTS_TOP = 12;
const BOTTOM = 7;
const SEARCH_HEIGHT = 44;

// Their height at the default text size, for the pushed header's first frame.
export const CONTROLS_ESTIMATE = SEARCH_TOP + SEARCH_HEIGHT + SEGMENTS_TOP + 40 + BOTTOM;

// Text in the pinned header stops at the headings' cap, so the header never covers the list it filters.
const capped = (size: number, layout: Layout) => capRole('titleMd', scaleFont(size, layout), layout);

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      paddingBottom: BOTTOM,
    },
    searchRow: {
      marginTop: scaleSpace(SEARCH_TOP, layout),
      ...fitHeight(SEARCH_HEIGHT, capped(20, layout), 1),
      borderRadius: theme.radius.md,
      paddingHorizontal: scaleSpace(theme.spacing.md, layout) + 2,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(10, layout),
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    searchRowActive: {
      borderWidth: 1.5,
      borderColor: colors.accent,
      paddingHorizontal: scaleSpace(theme.spacing.md, layout) + 1.5,
    },
    searchInput: {
      flex: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: capped(15, layout),
      // Plus Jakarta Sans collapses its spacing in a TextInput, as in Form/Input.
      letterSpacing: 0.2,
      color: colors.text,
      padding: 0,
    },
    clear: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    resultNote: {
      marginTop: scaleSpace(10, layout),
      fontFamily: theme.fonts.semiBold,
      fontSize: capped(theme.fontSizes.caption, layout),
      lineHeight: capped(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    segments: {
      marginTop: scaleSpace(SEGMENTS_TOP, layout),
    },
  });

export default createStyles;
