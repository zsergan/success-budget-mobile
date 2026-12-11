import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const NET_LINE = 46;

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // The shared summary card of Home and Spaces and of Stats.
    card: {
      borderRadius: 20,
      padding: scaleSpace(18, layout),
      rowGap: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    label: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(12.5, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    // The figure follows the width fully, so it keeps its room in the card on an SE.
    net: {
      fontFamily: theme.fonts.bold,
      fontSize: capRole('display', scaleFont(40, layout, 1), layout),
      lineHeight: capRole('display', scaleFont(NET_LINE, layout, 1), layout),
      letterSpacing: -1.6,
    },
    netLong: {
      fontSize: capRole('display', scaleFont(34, layout, 1), layout),
    },
    caption: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    result: {
      marginTop: 2,
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(13.5, layout),
      lineHeight: scaleFont(19, layout),
      color: colors.text,
    },
    // Side by side the two totals are cut short under large text; they stack instead.
    panels: {
      marginTop: scaleSpace(10, layout),
      flexDirection: layout.isLargeText ? 'column' : 'row',
      gap: scaleSpace(10, layout),
    },
    // Inset on the screen's own background, as the design draws them.
    panel: {
      flex: layout.isLargeText ? undefined : 1,
      minWidth: 0,
      borderRadius: theme.radius.md,
      paddingVertical: scaleSpace(11, layout),
      paddingHorizontal: scaleSpace(12, layout),
      rowGap: 3,
      backgroundColor: colors.bg,
    },
    panelLabel: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    amount: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      lineHeight: scaleFont(21, layout),
      letterSpacing: -0.3,
      color: colors.text,
    },
    change: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 3,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    changeText: {
      flexShrink: 1,
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
    },
    footnote: {
      marginTop: scaleSpace(8, layout),
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(11.5, layout),
      lineHeight: scaleFont(15, layout),
      color: colors.muted,
    },
    loading: {
      rowGap: 4,
    },
    netPlaceholder: {
      width: '58%',
      height: 34,
      marginVertical: (capRole('display', scaleFont(NET_LINE, layout, 1), layout) - 34) / 2,
      borderRadius: 10,
    },
    amountPlaceholder: {
      width: '62%',
      height: 12,
      marginVertical: (scaleFont(21, layout) - 12) / 2,
    },
    error: {
      minHeight: 120,
      alignItems: 'center',
      justifyContent: 'center',
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    errorText: {
      textAlign: 'center',
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      color: colors.text,
    },
    retry: {
      minHeight: 36,
      paddingHorizontal: scaleSpace(14, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 7,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    retryText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
    },
  });

export default createStyles;
