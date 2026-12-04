import { Children, Fragment } from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

interface Props {
  // The heading over the card; the same treatment wherever rows are grouped.
  label?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

// A titled card of rows divided by hairlines; rows rendered as null leave no gap.
const ListGroup = ({ label, children, style }: Props) => {
  const styles = useThemedStyles(createStyles);
  const rows = Children.toArray(children);

  return (
    <View style={[styles.group, style]}>
      {label && (
        <Text style={styles.label} accessibilityRole="header">
          {label}
        </Text>
      )}

      <View style={styles.card}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 && <View style={styles.divider} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
};

export default ListGroup;
