import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { fitHeight, scaleFont } from '@shared/layout';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';
import { chipLabel, EDGE, PILL, ROUND, TALL_PILL, TARGET } from '../metrics';

export const PILL_BORDER = 1;

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) => {
  const label = chipLabel(layout, 'free');
  const glassLabel = chipLabel(layout, 'header');
  const fixedLabel = chipLabel(layout, 'fixed');

  return StyleSheet.create({
    target: {
      maxWidth: '100%',
      minHeight: TARGET,
      justifyContent: 'center',
    },
    pill: {
      ...fitHeight(PILL, label.lineHeight, 1),
      paddingHorizontal: EDGE,
      borderRadius: ROUND,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: 6,
      borderWidth: PILL_BORDER,
      borderColor: colors.hairline,
    },
    pillGlass: {
      ...fitHeight(PILL, glassLabel.lineHeight, 1),
      backgroundColor: glass.chip,
      borderColor: glass.chip,
    },
    pillFixed: fitHeight(PILL, fixedLabel.lineHeight, 1),
    // An avatar or a second line takes the 40-pt pill; the avatar sits near the edge, like the text's padding.
    pillTall: {
      minHeight: TALL_PILL,
      paddingVertical: 4,
      paddingLeft: 7,
      paddingRight: 12,
    },
    pressed: {
      backgroundColor: hexToRgba(colors.text, 0.08),
    },
    selected: {
      backgroundColor: colors.text,
      borderColor: colors.text,
    },
    dashed: {
      borderStyle: 'dashed',
      borderColor: colors.muted,
    },
    texts: {
      flexShrink: 1,
      minWidth: 0,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    label: {
      flexShrink: 1,
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      ...label,
      color: colors.muted,
    },
    labelGlass: {
      ...glassLabel,
      color: colors.text,
    },
    labelFixed: fixedLabel,
    labelSelected: {
      color: colors.bg,
    },
    detail: {
      paddingRight: 2,
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      lineHeight: scaleFont(theme.lineHeights.micro, layout),
      color: colors.muted,
    },
    detailSelected: {
      color: colors.bg,
    },
  });
};

export default createStyles;
