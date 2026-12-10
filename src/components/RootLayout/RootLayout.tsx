import type { ReactNode } from 'react';
import { useRef } from 'react';
import type { ScrollView, StyleProp, ViewStyle } from 'react-native';
import { View, KeyboardAvoidingView, TouchableWithoutFeedback, Keyboard, Platform } from 'react-native';
import type { Edge } from 'react-native-safe-area-context';

import type { PushedHeaderProps } from '@components/PushedHeader/PushedHeader';
import FrameScrollView from '@components/ScreenFrame/FrameScrollView';
import ScreenFrame, { useScreenTopInset } from '@components/ScreenFrame/ScreenFrame';
import { FieldRevealProvider, useFieldRevealScroll } from './FieldReveal';

import useScreenRefresh from '@hooks/useScreenRefresh';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

interface Props {
  children: ReactNode;
  scrollable?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  edges?: Edge[];
  // Scrollable only: content scrolls under a blurred status bar instead of clipping at the top inset.
  blurredStatusBar?: boolean;
  // A screen pushed over a tab: its pinned header, which the content starts below and scrolls under.
  header?: PushedHeaderProps;
  // Below the content, outside its scroll: it stays right above the keyboard however long the content is.
  footer?: ReactNode;
  // Scrollable only: what a pull, or a tap on the tab with the screen at its top, asks for again.
  refresh?: () => void;
  isRefreshing?: boolean;
}

type ContainerProps = Pick<Props, 'children' | 'style' | 'contentContainerStyle' | 'refresh' | 'isRefreshing'> & {
  hasHeader: boolean;
};

const ScrollViewContainer = ({
  children,
  style,
  contentContainerStyle,
  refresh,
  isRefreshing,
  hasHeader,
}: ContainerProps) => {
  const styles = useThemedStyles(createStyles);
  const topInset = useScreenTopInset();
  const scrollRef = useRef<ScrollView>(null);
  const fieldReveal = useFieldRevealScroll(scrollRef, topInset);
  const { onScroll: trackScroll, ...screenRefresh } = useScreenRefresh({
    scrollRef,
    refresh,
    isBusy: isRefreshing,
    progressViewOffset: hasHeader ? topInset : undefined,
  });

  return (
    <FrameScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      style={[styles.scroll, style]}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      {...screenRefresh}
      onScroll={(event) => {
        trackScroll(event);
        fieldReveal.onScroll(event);
      }}
      onLayout={fieldReveal.onLayout}
    >
      <FieldRevealProvider value={fieldReveal.value}>{children}</FieldRevealProvider>
    </FrameScrollView>
  );
};

const ViewContainer = ({ children, style }: ContainerProps) => {
  const styles = useThemedStyles(createStyles);
  const topInset = useScreenTopInset();

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={[styles.container, style, topInset > 0 && { marginTop: topInset }]}>{children}</View>
    </TouchableWithoutFeedback>
  );
};

const RootLayout = ({
  children,
  scrollable,
  style,
  contentContainerStyle,
  edges,
  blurredStatusBar,
  header,
  footer,
  refresh,
  isRefreshing,
}: Props) => {
  const styles = useThemedStyles(createStyles);
  const Container = scrollable ? ScrollViewContainer : ViewContainer;

  return (
    <ScreenFrame edges={edges} blurredStatusBar={blurredStatusBar && scrollable} header={header}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Container
          style={style}
          contentContainerStyle={contentContainerStyle}
          refresh={refresh}
          isRefreshing={isRefreshing}
          hasHeader={!!header}
        >
          {children}
        </Container>

        {footer}
      </KeyboardAvoidingView>
    </ScreenFrame>
  );
};

export default RootLayout;
