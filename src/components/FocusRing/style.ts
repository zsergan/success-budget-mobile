import { StyleSheet } from 'react-native';

import type { ColorTheme } from '@shared/theme';

// Foundation → 3 · Selection controls: a 2-pt text-colour ring past a 2-pt page-background gap.
export const RING = 2;
export const GAP = 2;

const createStyles = ({ colors }: ColorTheme) =>
  StyleSheet.create({
    ring: {
      position: 'absolute',
      borderWidth: RING,
      borderColor: colors.text,
    },
    gap: {
      ...StyleSheet.absoluteFill,
      borderWidth: GAP,
      borderColor: colors.bg,
    },
  });

export default createStyles;
