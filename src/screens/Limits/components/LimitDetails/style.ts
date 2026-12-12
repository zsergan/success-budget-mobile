import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, scaleSpace, screenPadding, textRole } from '@shared/layout';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // Shrinks under the sheet's maximum height; only the body scrolls, the title and Edit limit stay.
    root: {
      flexShrink: 1,
    },
    header: {
      paddingHorizontal: screenPadding(layout),
      paddingBottom: scaleSpace(theme.spacing.xs, layout),
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: scaleSpace(10, layout),
    },
    titleBlock: {
      flex: 1,
      minWidth: 0,
      paddingTop: scaleSpace(theme.spacing.sm, layout),
      rowGap: scaleSpace(theme.spacing.xs, layout),
    },
    title: {
      fontFamily: theme.fonts.semiBold,
      ...textRole('titleSm', layout),
      letterSpacing: theme.letterSpacing.titleSm,
      color: colors.text,
    },
    scope: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(18, layout),
      color: colors.muted,
    },
    // A 44 pt target around the 32 pt circle.
    closeButton: {
      width: 44,
      height: 44,
      marginRight: -6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    scroll: {
      flexGrow: 0,
      flexShrink: 1,
    },
    body: {
      paddingHorizontal: screenPadding(layout),
      paddingTop: scaleSpace(theme.spacing.sm, layout),
      paddingBottom: scaleSpace(theme.spacing.lg, layout),
      rowGap: scaleSpace(theme.spacing.md, layout),
    },
    summary: {
      borderRadius: theme.radius.lg - 4,
      padding: scaleSpace(14, layout),
      rowGap: scaleSpace(10, layout),
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    summaryOver: {
      borderColor: hexToRgba(colors.danger, 0.32),
    },
    summaryTop: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: scaleSpace(10, layout),
      rowGap: scaleSpace(theme.spacing.xs, layout),
    },
    spent: {
      fontFamily: theme.fonts.semiBold,
      fontSize: capRole('titleMd', 22, layout),
      letterSpacing: -0.4,
      color: colors.text,
    },
    cap: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      letterSpacing: 0,
      color: colors.muted,
    },
    month: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      color: colors.muted,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(6, layout),
    },
    statusText: {
      flexShrink: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
    },
    search: {
      minHeight: 44,
      borderRadius: theme.radius.md,
      paddingLeft: scaleSpace(theme.spacing.md, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    // The text colour, not amber: amber is not a selection colour.
    searchActive: {
      borderWidth: 1.5,
      borderColor: colors.text,
    },
    searchInput: {
      flex: 1,
      paddingVertical: scaleSpace(10, layout),
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
    },
    searchClear: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    list: {
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    listHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: scaleSpace(10, layout),
    },
    listLabel: {
      flexShrink: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      color: colors.muted,
    },
    pill: {
      minHeight: 24,
      paddingHorizontal: scaleSpace(9, layout),
      borderRadius: 8,
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    pillText: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      color: colors.text,
    },
    rows: {
      borderRadius: theme.radius.lg - 4,
      overflow: 'hidden',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    row: {
      minHeight: 52,
      paddingVertical: scaleSpace(9, layout),
      paddingHorizontal: scaleSpace(14, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
    },
    rowDivided: {
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    rowName: {
      flex: 1,
      minWidth: 0,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      lineHeight: scaleFont(theme.lineHeights.label, layout),
      color: colors.text,
    },
    actions: {
      paddingHorizontal: screenPadding(layout),
      paddingTop: scaleSpace(theme.spacing.sm, layout),
    },
  });

export default createStyles;
