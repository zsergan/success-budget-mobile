import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace, screenPadding, textRole } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // Transactions → History, nw-T2: title, what is on and Close; then Type and Assigned to.
    header: {
      paddingHorizontal: screenPadding(layout),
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
      fontFamily: theme.fonts.bold,
      ...textRole('titleSm', layout),
      color: colors.text,
    },
    summary: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(12.5, layout),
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
    sectionTitle: {
      paddingHorizontal: screenPadding(layout),
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(15, layout),
      lineHeight: scaleFont(theme.lineHeights.label, layout),
      color: colors.text,
    },
    typeTitle: {
      marginTop: scaleSpace(theme.spacing.lg, layout),
    },
    segments: {
      marginTop: scaleSpace(theme.spacing.sm, layout),
      marginHorizontal: screenPadding(layout),
    },
    assignmentTitle: {
      marginTop: scaleSpace(theme.spacing.xl, layout),
      marginBottom: scaleSpace(theme.spacing.xs, layout),
    },
    section: {
      paddingHorizontal: screenPadding(layout),
      paddingTop: scaleSpace(theme.spacing.md, layout),
      paddingBottom: scaleSpace(4, layout),
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      lineHeight: scaleFont(theme.lineHeights.micro, layout),
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      color: colors.muted,
    },
    row: {
      minHeight: 56,
      paddingHorizontal: screenPadding(layout),
      paddingVertical: scaleSpace(theme.spacing.sm, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
    },
    iconBox: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    texts: {
      flex: 1,
      minWidth: 0,
      rowGap: 1,
    },
    label: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      lineHeight: scaleFont(theme.lineHeights.label, layout),
      color: colors.text,
    },
    clear: {
      marginTop: scaleSpace(theme.spacing.md, layout),
      marginHorizontal: screenPadding(layout),
    },
    sub: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
  });

export default createStyles;
