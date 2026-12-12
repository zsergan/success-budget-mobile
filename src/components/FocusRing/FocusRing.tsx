import { View } from 'react-native';

import useThemedStyles from '@hooks/useThemedStyles';

import createStyles, { GAP, RING } from './style';

interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface Props {
  // The corner radius of the element it surrounds.
  radius: number;
  // Where that element's edges lie inside the parent's padding box: negative past the parent's own border.
  inset?: number | Edges;
}

// The keyboard focus of a selection control, drawn around an element without taking part in layout or touches.
const FocusRing = ({ radius, inset = 0 }: Props) => {
  const styles = useThemedStyles(createStyles);
  const edges = typeof inset === 'number' ? { top: inset, right: inset, bottom: inset, left: inset } : inset;
  const outset = RING + GAP;

  return (
    <View
      testID="focus-ring"
      pointerEvents="none"
      style={[
        styles.ring,
        {
          top: edges.top - outset,
          right: edges.right - outset,
          bottom: edges.bottom - outset,
          left: edges.left - outset,
          borderRadius: radius + outset,
        },
      ]}
    >
      <View style={[styles.gap, { borderRadius: radius + GAP }]} />
    </View>
  );
};

export default FocusRing;
