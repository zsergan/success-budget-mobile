import { StyleSheet } from 'react-native';

// Header chips (Transactions.dc.html, tx-rules): filter chips on the glass that wrap to more rows instead of being cut.
const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 6,
    },
  });

export default createStyles;
