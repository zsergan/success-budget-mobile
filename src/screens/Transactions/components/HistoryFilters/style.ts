import { StyleSheet } from 'react-native';

// Header chips (Transactions → History, tx-rules): one row that never wraps; the period label truncates first.
const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      columnGap: 6,
    },
    period: {
      flexShrink: 1,
      minWidth: 0,
    },
    filters: {
      flexShrink: 0,
    },
  });

export default createStyles;
