import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace, textRole } from '@shared/layout';
import theme from '@shared/theme';

export const ROW_ICON_SIZE = 36;

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    group: {
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    label: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      paddingLeft: scaleSpace(theme.spacing.xs, layout),
      color: colors.muted,
    },
    card: {
      borderRadius: theme.radius.lg,
      overflow: 'hidden',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    divider: {
      height: 1,
      marginLeft: scaleSpace(theme.spacing.lg, layout) + ROW_ICON_SIZE + scaleSpace(theme.spacing.md, layout),
      backgroundColor: colors.hairline,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
      minHeight: 60,
      paddingVertical: scaleSpace(theme.spacing.md, layout),
      paddingHorizontal: scaleSpace(theme.spacing.lg, layout),
    },
    rowSelected: {
      backgroundColor: colors.warnSoft,
    },
    rowDisabled: {
      opacity: 0.5,
    },
    iconBox: {
      width: ROW_ICON_SIZE,
      height: ROW_ICON_SIZE,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    iconBoxProminent: {
      width: 44,
      height: 44,
      borderRadius: 14,
    },
    initialProminent: {
      fontSize: 18,
    },
    iconBoxDanger: {
      backgroundColor: colors.dangerSoft,
    },
    initial: {
      fontFamily: theme.fonts.bold,
      fontSize: 15,
    },
    text: {
      flex: 1,
      minWidth: 0,
      rowGap: 2,
    },
    rowLabel: {
      ...textRole('label', layout),
      fontFamily: theme.fonts.semiBold,
      color: colors.text,
    },
    rowLabelDanger: {
      color: colors.danger,
    },
    rowSub: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.medium,
      color: colors.muted,
    },
    value: {
      ...textRole('label', layout),
      flexShrink: 1,
      maxWidth: '45%',
      fontFamily: theme.fonts.semiBold,
      color: colors.text,
      textAlign: 'right',
    },
    valueStacked: {
      maxWidth: '100%',
      textAlign: 'left',
    },
    valueMuted: {
      color: colors.muted,
    },
  });

export default createStyles;
