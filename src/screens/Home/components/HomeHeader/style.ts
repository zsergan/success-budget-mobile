import { StyleSheet } from 'react-native';

// Home Page and Wallets.dc.html: the material reaches 18 pt below the rows and fades out over its last 28.
export const ROWS_TOP = 2;
export const EDGE_BELOW_ROWS = 18;
export const FADE_HEIGHT = 28;

const createStyles = () =>
  StyleSheet.create({
    root: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    rows: {
      paddingHorizontal: 10,
    },
  });

export default createStyles;
