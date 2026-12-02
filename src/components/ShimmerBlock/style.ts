import { StyleSheet } from 'react-native';

import type { ColorTheme } from '@shared/theme';

const createStyles = ({ colors }: ColorTheme) =>
  StyleSheet.create({
    block: {
      borderRadius: 6,
      backgroundColor: colors.track,
    },
  });

export default createStyles;
