import { Text, View } from 'react-native';

import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

interface Props {
  title: string;
  // What the screen is of, read-only: the space, the month.
  context?: string;
}

const GlassHeaderTitle = ({ title, context }: Props) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>

      {context && (
        <View style={styles.context}>
          <Text style={styles.contextText} numberOfLines={1}>
            {context}
          </Text>
        </View>
      )}
    </View>
  );
};

export default GlassHeaderTitle;
