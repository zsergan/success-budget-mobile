import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, scaleSpace, screenPadding, textRole } from '@shared/layout';
import theme from '@shared/theme';

// The selector is drawn on Home's glass header (Home Page and Wallets.dc.html): a 36 pt chip in a 44 pt touch row.
const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      flexShrink: 1,
      minWidth: 0,
    },
    touch: {
      minHeight: 44,
      paddingHorizontal: 4,
      justifyContent: 'center',
    },
    chip: {
      alignSelf: 'flex-start',
      maxWidth: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 36,
      borderRadius: 13,
      paddingLeft: 5,
      paddingRight: scaleSpace(10, layout),
      columnGap: scaleSpace(theme.spacing.sm, layout),
      backgroundColor: glass.chip,
    },
    chipIcon: {
      width: 26,
      height: 26,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: glass.fill,
    },
    // Shrinks first, so a long name gives way and the currency stays whole.
    chipName: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: theme.fonts.bold,
      fontSize: capRole('titleMd', scaleFont(theme.fontSizes.label, layout), layout),
      lineHeight: capRole('titleMd', scaleFont(18, layout), layout),
      color: colors.text,
    },
    chipBadge: {
      minHeight: 19,
      paddingHorizontal: 6,
      borderRadius: 6,
      justifyContent: 'center',
      backgroundColor: glass.fill,
    },
    chipBadgeText: {
      fontFamily: theme.fonts.bold,
      fontSize: capRole('titleMd', scaleFont(10, layout), layout),
      letterSpacing: 0.4,
      color: colors.text,
    },
    currencyBadge: {
      minHeight: 21,
      paddingHorizontal: scaleSpace(7, layout),
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    currencyBadgeText: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      letterSpacing: theme.letterSpacing.micro,
      color: colors.text,
    },
    sheetContent: {
      paddingHorizontal: screenPadding(layout),
      paddingTop: scaleSpace(theme.spacing.lg, layout),
      rowGap: scaleSpace(theme.spacing.md, layout),
    },
    handle: {
      width: 38,
      height: 4,
      borderRadius: 2,
      alignSelf: 'center',
      backgroundColor: colors.track,
    },
    sheetHeader: {
      rowGap: scaleSpace(theme.spacing.xs, layout),
    },
    sheetTitle: {
      fontFamily: theme.fonts.semiBold,
      ...textRole('titleSm', layout),
      letterSpacing: theme.letterSpacing.titleSm,
      color: colors.text,
    },
    sheetSubtitle: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
      color: colors.muted,
    },
    rows: {
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
      padding: scaleSpace(theme.spacing.sm, layout) + 2,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    rowActive: {
      backgroundColor: `${colors.accent}1A`,
      borderColor: colors.accent,
    },
    rowIconBox: {
      width: 40,
      height: 40,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    rowText: {
      flex: 1,
      rowGap: scaleSpace(3, layout),
    },
    rowName: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.text,
    },
    rowMeta: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      color: colors.muted,
    },
    createRow: {
      minHeight: 52,
      borderRadius: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: scaleSpace(theme.spacing.sm, layout) + 1,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.hairline,
      backgroundColor: colors.surface,
    },
    createRowText: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.text,
    },
  });

export default createStyles;
