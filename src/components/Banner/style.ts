import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: scaleSpace(10, layout),
      borderRadius: 16,
      paddingVertical: scaleSpace(theme.spacing.md, layout),
      paddingHorizontal: scaleSpace(14, layout),
    },
    // The action's 44-pt target reaches the edges, so the text keeps its own padding.
    rootWithAction: {
      alignItems: 'center',
      paddingVertical: scaleSpace(6, layout),
      paddingRight: scaleSpace(6, layout),
    },
    iconTop: {
      marginTop: (scaleFont(theme.lineHeights.bodySm, layout) - 16) / 2,
    },
    textColumn: {
      flex: 1,
      rowGap: 2,
    },
    textColumnWithAction: {
      paddingVertical: scaleSpace(6, layout),
    },
    title: {
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
      color: colors.text,
    },
    text: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
      color: colors.text,
    },
    action: {
      minWidth: 44,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: scaleSpace(4, layout),
      paddingHorizontal: scaleSpace(theme.spacing.sm, layout),
    },
    // Bold under-measures its width in a content-sized label (see cde3346).
    actionText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
    },
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: scaleSpace(11, layout),
      paddingVertical: scaleSpace(13, layout),
      paddingHorizontal: scaleSpace(14, layout),
      borderRadius: 16,
      borderWidth: 1,
    },
    cardIcon: {
      marginTop: 1,
    },
    cardTextColumn: {
      flex: 1,
      rowGap: scaleSpace(theme.spacing.xs, layout),
    },
    cardTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(13.5, layout),
      lineHeight: scaleFont(18, layout),
      letterSpacing: -0.1,
    },
    cardText: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(12.5, layout),
      lineHeight: scaleFont(18, layout),
    },
    cardAction: {
      marginTop: scaleSpace(6, layout),
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(6, layout),
      minWidth: 44,
      minHeight: 32,
      paddingHorizontal: scaleSpace(13, layout),
      justifyContent: 'center',
      borderRadius: 11,
      borderWidth: 1,
      backgroundColor: colors.elevated,
    },
    // Bold under-measures its width in a content-sized label (see cde3346).
    cardActionText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.text,
    },
  });

export default createStyles;
