import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TextLink from '@components/Buttons/TextLink/TextLink';
import TinyButton from '@components/Buttons/TinyButton/TinyButton';
import Icon from '@components/Icon/Icon';
import RootLayout from '@components/RootLayout/RootLayout';
import useKeyboardHeight from '@hooks/useKeyboardHeight';
import useLayout from '@hooks/useLayout';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { ThemeColors } from '@shared/theme';
import type { IconType } from '@shared/types';

import createStyles, { bottomGap } from './style';

type IllustrationTone = 'neutral' | 'ok' | 'warn';

const illustrationTones = (colors: ThemeColors): Record<IllustrationTone, { background: string; icon: string }> => ({
  neutral: { background: colors.track, icon: colors.text },
  ok: { background: colors.okSoft, icon: colors.ok },
  warn: { background: colors.warnSoft, icon: colors.warnText },
});

interface Props {
  title: string;
  // Left out where a small screen with the keyboard up needs the room.
  description?: string;
  // Hidden while the keyboard is up, so the form and its action keep the room.
  illustration?: { icon: IconType; tone: IllustrationTone };
  // Under the description, part of the header (e.g. the address a code went to).
  headerAccessory?: ReactNode;
  // Left out on a screen with nowhere to go back to.
  onBackButtonPress?: () => void;
  children: ReactNode;
  action: ReactNode;
  prompt?: { text: string; linkTitle: string; onLinkPress: () => void };
}

const FormLayout = ({
  title,
  description,
  illustration,
  headerAccessory,
  onBackButtonPress,
  children,
  action,
  prompt,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const layout = useLayout();
  const isKeyboardUp = useKeyboardHeight() > 0;
  const illustrationTone = illustration && illustrationTones(colors)[illustration.tone];

  const footer = (
    <View style={[styles.footer, isKeyboardUp && styles.footerPinned]}>
      {action}

      {prompt && (
        <View style={styles.prompt}>
          <Text style={styles.promptText}>{prompt.text}</Text>

          <TextLink title={prompt.linkTitle} onPress={prompt.onLinkPress} />
        </View>
      )}
    </View>
  );

  return (
    <RootLayout
      scrollable
      edges={['top', 'left', 'right']}
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: isKeyboardUp ? 0 : Math.max(bottomGap(layout), bottom) },
      ]}
      // With the keyboard up the action is pinned above it; otherwise it follows the content, even at large text sizes.
      footer={isKeyboardUp ? footer : undefined}
    >
      {onBackButtonPress && (
        <View style={styles.backRow}>
          <TinyButton
            icon="back"
            size="lg"
            iconWrap={false}
            strokeWidth={2}
            accessibilityLabel="Back"
            onPress={onBackButtonPress}
          />
        </View>
      )}

      <View style={styles.header}>
        {illustration && illustrationTone && !isKeyboardUp && (
          <View style={[styles.illustration, { backgroundColor: illustrationTone.background }]}>
            <Icon name={illustration.icon} size={32} color={illustrationTone.icon} strokeWidth={2.2} />
          </View>
        )}

        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>

        {description && <Text style={styles.description}>{description}</Text>}

        {headerAccessory}
      </View>

      <View style={styles.body}>{children}</View>

      <View style={styles.spacer} />

      {!isKeyboardUp && footer}
    </RootLayout>
  );
};

export default FormLayout;
