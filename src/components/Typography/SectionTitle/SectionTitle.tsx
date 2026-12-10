import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

interface Props {
  title: string;
  // A second line under the title, starting at its left edge.
  subtitle?: string;
  button?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

const SectionTitle = ({ title, subtitle, button, style }: Props) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.root, style]}>
      <View style={styles.titleContainer}>
        {subtitle ? (
          <View style={styles.titleColumn}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          </View>
        ) : (
          title && <Text style={styles.title}>{title}</Text>
        )}
      </View>

      {button}
    </View>
  );
};

export default SectionTitle;
