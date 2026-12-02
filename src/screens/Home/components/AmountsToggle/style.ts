import { StyleSheet } from 'react-native';

import type { ColorTheme } from '@shared/theme';

const createStyles = ({ glass }: ColorTheme) =>
  StyleSheet.create({
    touch: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chip: {
      width: 36,
      height: 36,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: glass.chip,
    },
    chipActive: {
      backgroundColor: glass.fillActive,
    },
  });

export default createStyles;
