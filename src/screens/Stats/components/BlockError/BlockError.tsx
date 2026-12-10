import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

import { SectionError } from '@components';
import { useThemedStyles } from '@hooks';

import createStyles from './style';

interface Props {
  title: string;
  onRetry: () => void;
  // The block's own height, so failing never moves its neighbours.
  style?: StyleProp<ViewStyle>;
}

const BlockError = ({ title, onRetry, style }: Props) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.slot, style]}>
      <SectionError text={title} onRetry={onRetry} retryAccessibilityLabel={`Retry: ${title}`} />
    </View>
  );
};

export default BlockError;
