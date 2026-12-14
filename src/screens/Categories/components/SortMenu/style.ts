import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';

// Foundation → 3 · Menu: an elevated card, radius 16 and 248 pt wide, with rows of at least 56 pt.
const CARD_WIDTH = 248;
const OPTION_HEIGHT = 56;

const createStyles = ({ colors, elevation }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // The chip's leading slot sits for an avatar; an icon starts 11 pt in, as in the specimen.
    leading: {
      marginLeft: 4,
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
    },
    card: {
      position: 'absolute',
      width: CARD_WIDTH,
      maxWidth: '90%',
      borderRadius: 16,
      backgroundColor: colors.elevated,
      ...elevation.menu,
    },
    cardUnmeasured: {
      opacity: 0,
    },
    title: {
      paddingTop: 11,
      paddingBottom: 7,
      paddingHorizontal: 14,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      color: colors.muted,
    },
    option: {
      minHeight: OPTION_HEIGHT,
      paddingVertical: 8,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    optionPressed: {
      backgroundColor: hexToRgba(colors.text, 0.06),
    },
    optionText: {
      flex: 1,
      minWidth: 0,
      rowGap: 2,
    },
    optionLabel: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(15, layout),
      color: colors.text,
    },
    optionDescription: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
  });

export default createStyles;
