import type { StyleProp, ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import type { Money } from '@api/dto';
import { useLayout, useThemedStyles } from '@hooks';
import type { DayHeading } from '@shared/utils';
import { formatSignedAmount, keepTogether } from '@shared/utils';

import createStyles from './style';

interface Props extends DayHeading {
  // The server's net of the whole day; null if it did not send one.
  total: Money | null;
  currencyCode?: string;
  style?: StyleProp<ViewStyle>;
}

// A day above its card: "Today  Sat, Aug 29" and the day's net on the right, never with a plus. Under large text the
// date takes a line of its own, as beside the total it would break in two, and a total with no room drops below.
const DayHeader = ({ name, detail, total, currencyCode, style }: Props) => {
  const styles = useThemedStyles(createStyles);
  const { isLargeText } = useLayout();
  const title = <Text style={styles.name}>{name}</Text>;
  const date = <Text style={styles.detail}>{keepTogether(detail)}</Text>;

  return (
    <View style={style} accessible accessibilityRole="header">
      <View style={[styles.row, isLargeText && styles.rowWrapped]}>
        {isLargeText ? (
          title
        ) : (
          <View style={styles.heading}>
            {title}
            {date}
          </View>
        )}

        {total !== null && <Text style={styles.total}>{keepTogether(formatSignedAmount(total, currencyCode))}</Text>}
      </View>

      {isLargeText && date}
    </View>
  );
};

export default DayHeader;
