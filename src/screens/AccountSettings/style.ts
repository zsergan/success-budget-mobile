import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import { scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = (layout: Layout) =>
  StyleSheet.create({
    body: {
      rowGap: scaleSpace(theme.spacing.xxl, layout),
    },
  });

export default createStyles;
