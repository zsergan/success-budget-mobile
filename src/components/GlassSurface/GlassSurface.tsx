import type { ReactNode, RefObject } from 'react';
import { useState } from 'react';
import type { LayoutChangeEvent, StyleProp, View as ViewType, ViewStyle } from 'react-native';
import { Platform, StyleSheet, View } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

import useTheme from '@hooks/useTheme';

import styles from './style';
import useReduceTransparency from './useReduceTransparency';

// The mask's alpha, not a drawn colour: opaque keeps the blur, transparent fades it out.
// eslint-disable-next-line no-restricted-syntax
const MASK_OPAQUE = 'black';
// Tuned against screenshots of the design's 18-20px CSS blur; Expo's intensity is not a radius.
const DEFAULT_INTENSITY = 40;
// Below Android 12 the blur would be a plain translucent view, which shows the content through it unblurred.
const MIN_ANDROID_BLUR_API = 31;

interface Fade {
  // Points above the lower edge where the fade starts.
  height: number;
  // `opaqueColor` at zero alpha, so the fade never greys out.
  clearColor: string;
}

interface Props {
  style?: StyleProp<ViewStyle>;
  // Over the blur: one tint, or the tint at the top and where the fade starts.
  tint: string | [string, string];
  // In place of blur and tint under Reduce Transparency, or where blur is unavailable.
  opaqueColor: string;
  fade?: Fade;
  // Android blurs only what is inside this BlurTargetView, which must not contain the surface.
  blurTarget?: RefObject<ViewType | null>;
  intensity?: number;
  children?: ReactNode;
  testID?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
}

const canBlur = (blurTarget: Props['blurTarget']) =>
  Platform.OS === 'android' ? !!blurTarget && Number(Platform.Version) >= MIN_ANDROID_BLUR_API : true;

// The translucent material behind the tab panel and Home's header: blurred content under a tint, or one opaque colour.
const GlassSurface = ({
  style,
  tint,
  opaqueColor,
  fade,
  blurTarget,
  intensity = DEFAULT_INTENSITY,
  children,
  testID,
  onLayout,
}: Props) => {
  const { scheme } = useTheme();
  const isReduced = useReduceTransparency();
  const [height, setHeight] = useState(0);
  const isOpaque = isReduced || !canBlur(blurTarget);

  const handleLayout = (event: LayoutChangeEvent) => {
    setHeight(event.nativeEvent.layout.height);
    onLayout?.(event);
  };

  const [top, edge] = isOpaque ? [opaqueColor, opaqueColor] : typeof tint === 'string' ? [tint, tint] : tint;
  const fadeStart = fade && height > 0 ? Math.max(0, height - fade.height) / height : 1;

  const blur = (
    <BlurView
      intensity={intensity}
      tint={scheme}
      blurTarget={blurTarget}
      blurMethod="dimezisBlurViewSdk31Plus"
      style={StyleSheet.absoluteFill}
    />
  );

  return (
    <View testID={testID} style={[styles.root, style]} onLayout={handleLayout}>
      {!isOpaque && (
        <View testID={testID && `${testID}-blur`} style={styles.layer}>
          {fade ? (
            <MaskedView
              style={StyleSheet.absoluteFill}
              maskElement={
                <LinearGradient
                  colors={[MASK_OPAQUE, MASK_OPAQUE, 'transparent']}
                  locations={[0, fadeStart, 1]}
                  style={StyleSheet.absoluteFill}
                />
              }
            >
              {blur}
            </MaskedView>
          ) : (
            blur
          )}
        </View>
      )}

      {fade ? (
        <LinearGradient colors={[top, edge, fade.clearColor]} locations={[0, fadeStart, 1]} style={styles.layer} />
      ) : top === edge ? (
        <View style={[styles.layer, { backgroundColor: top }]} />
      ) : (
        <LinearGradient colors={[top, edge]} style={styles.layer} />
      )}

      {children}
    </View>
  );
};

export default GlassSurface;
