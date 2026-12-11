import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace, screenPadding, textRole } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      borderRadius: theme.radius.lg,
      paddingVertical: scaleSpace(theme.spacing.xxl, layout),
      paddingHorizontal: screenPadding(layout),
      alignItems: 'center',
      rowGap: scaleSpace(theme.spacing.lg, layout),
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.hairline,
      backgroundColor: colors.surface,
    },
    iconBox: {
      width: 60,
      height: 60,
      borderRadius: theme.radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    textContainer: {
      // stretch so title/description's own width: '100%' resolves against a real width, not an ambiguous shrink-wrap parent.
      alignSelf: 'stretch',
      alignItems: 'center',
      rowGap: scaleSpace(theme.spacing.xs, layout) + 2,
    },
    title: {
      // Plus Jakarta Sans under-measures; see cde3346.
      width: '100%',
      textAlign: 'center',
      fontFamily: theme.fonts.semiBold,
      ...textRole('titleSm', layout),
      letterSpacing: theme.letterSpacing.titleSm,
      color: colors.text,
    },
    description: {
      // Without width: '100%' this can silently fail to wrap and overflow the screen instead.
      width: '100%',
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
      color: colors.muted,
      textAlign: 'center',
    },
    action: {
      alignSelf: 'stretch',
    },
    solidRoot: {
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: colors.hairline,
    },
    // Tertiary is outlined here, in either slot, so it still reads as a button on the card.
    tertiaryAction: {
      borderWidth: 1,
      borderColor: colors.hairline,
    },
  });

export default createStyles;
