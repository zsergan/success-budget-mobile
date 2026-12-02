import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
  layer: {
    ...StyleSheet.absoluteFill,
    pointerEvents: 'none',
  },
});

export default styles;
