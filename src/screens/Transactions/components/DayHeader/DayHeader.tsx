import type { StyleProp, ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import type { Money } from '@api/dto';
import { useThemedStyles } from '@hooks';
import type { DayHeading } from '@shared/utils';
import { formatSignedAmount, keepTogether } from '@shared/utils';

import createStyles from './style';

interface Props extends DayHeading {
  // The server's net of the whole day; null if it did not send one.
  total: Money | null;
  currencyCode?: string;
  style?: StyleProp<ViewStyle>;
}

// A day above its card: "Today  Sat, Aug 29" and the day's net on the right, never with a plus.
const DayHeader = ({ name, detail, total, currencyCode, style }: Props) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.root, style]} accessible accessibilityRole="header">
      <View style={styles.heading}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>

      {total !== null && <Text style={styles.total}>{keepTogether(formatSignedAmount(total, currencyCode))}</Text>}
    </View>
  );
};

export default DayHeader;
