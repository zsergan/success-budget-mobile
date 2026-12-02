import type { Ref } from 'react';
import type { ScrollViewProps } from 'react-native';
import { ScrollView, StyleSheet } from 'react-native';

import { useTabBarInset } from '@components/FloatingTabBar/TabBarInset';

import { useScreenTopInset } from './ScreenFrame';

const FrameScrollView = ({ contentContainerStyle, ...props }: ScrollViewProps & { ref?: Ref<ScrollView> }) => {
  const topInset = useScreenTopInset();
  const { obstruction } = useTabBarInset();
  const flat = StyleSheet.flatten(contentContainerStyle) ?? {};
  const { paddingTop } = flat;
  const paddingBottom = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding;

  return (
    <ScrollView
      {...props}
      contentContainerStyle={[
        contentContainerStyle,
        { paddingTop: topInset + (typeof paddingTop === 'number' ? paddingTop : 0) },
        obstruction > 0 && { paddingBottom: obstruction + (typeof paddingBottom === 'number' ? paddingBottom : 0) },
      ]}
      scrollIndicatorInsets={obstruction > 0 ? { bottom: obstruction } : undefined}
    />
  );
};

export default FrameScrollView;
