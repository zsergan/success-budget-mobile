import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

interface Props {
  // Its size and shape: the thing it stands in for.
  style?: StyleProp<ViewStyle>;
}

// A pulsing stand-in for content that has not loaded yet.
const ShimmerBlock = ({ style }: Props) => {
  const styles = useThemedStyles(createStyles);
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(1, { duration: 700 }), withTiming(0.4, { duration: 700 })),
      -1,
      true,
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[styles.block, style, animatedStyle]} />;
};

export default ShimmerBlock;
