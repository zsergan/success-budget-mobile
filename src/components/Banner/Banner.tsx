import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import Icon from '@components/Icon/Icon';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import type { ThemeColors } from '@shared/theme';
import type { IconType } from '@shared/types';

import createStyles from './style';

type Tone = 'warn' | 'danger' | 'success' | 'neutral';

interface Props {
  tone: Tone;
  title?: string;
  text: string;
  // Left out when the next step is in the form itself.
  actionLabel?: string;
  // Drawn before the action's label; left out, the label stands alone.
  actionIcon?: IconType;
  // What a screen reader says for the action when its label alone would be ambiguous.
  actionAccessibilityLabel?: string;
  isBusy?: boolean;
  onAction?: () => void;
  // 'card' is the bordered block that leads a form, with its action under the text.
  variant?: 'inline' | 'card';
  icon?: IconType;
}

const cardTone = (tone: Tone, colors: ThemeColors) =>
  ({
    danger: {
      background: colors.dangerSoft,
      border: colors.dangerBorder,
      accent: colors.danger,
      text: colors.dangerText,
    },
    warn: { background: colors.warnSoft, border: colors.warnBorder, accent: colors.warnText, text: colors.warnText },
    success: { background: colors.okSoft, border: colors.okBorder, accent: colors.okText, text: colors.okText },
    neutral: { background: colors.track, border: colors.hairline, accent: colors.text, text: colors.muted },
  })[tone];

// The inline block of Overlays and Feedback → 4: a tinted surface, the sign in the tone's text colour, the message in the
// body text colour and a text action.
const inlineTone = (tone: Tone, colors: ThemeColors) =>
  ({
    danger: { background: colors.dangerSoft, accent: colors.dangerText },
    warn: { background: colors.warnSoft, accent: colors.warnText },
    success: { background: colors.okSoft, accent: colors.okText },
    neutral: { background: colors.track, accent: colors.text },
  })[tone];

const DEFAULT_ICONS: Record<Tone, IconType> = { warn: 'alert', danger: 'alert', success: 'check', neutral: 'info' };

const CardBanner = ({
  tone,
  title,
  text,
  actionLabel,
  actionIcon,
  isBusy = false,
  onAction,
  icon = DEFAULT_ICONS[tone],
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const palette = cardTone(tone, colors);

  return (
    <View
      style={[styles.card, { backgroundColor: palette.background, borderColor: palette.border }]}
      accessibilityRole="alert"
    >
      <View style={styles.cardIcon}>
        <Icon name={icon} size={19} color={palette.accent} strokeWidth={2} />
      </View>

      <View style={styles.cardTextColumn}>
        {title && <Text style={[styles.cardTitle, { color: palette.text }]}>{title}</Text>}
        <Text style={[styles.cardText, { color: palette.text }]}>{text}</Text>

        {actionLabel && onAction && (
          <TouchableOpacity
            style={[styles.cardAction, { borderColor: palette.border }]}
            onPress={onAction}
            disabled={isBusy}
            activeOpacity={0.7}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            accessibilityState={{ disabled: isBusy, busy: isBusy }}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <>
                {actionIcon && <Icon name={actionIcon} size={13} color={colors.text} strokeWidth={2.1} />}
                <Text style={styles.cardActionText}>{actionLabel}</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// An inline message with the one step that resolves it, when there is one.
const Banner = (props: Props) => {
  const {
    tone,
    title,
    text,
    actionLabel,
    actionIcon,
    actionAccessibilityLabel,
    isBusy = false,
    onAction,
    variant = 'inline',
    icon = DEFAULT_ICONS[tone],
  } = props;
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);

  if (variant === 'card') {
    return <CardBanner {...props} />;
  }

  const palette = inlineTone(tone, colors);
  const hasAction = !!actionLabel && !!onAction;

  return (
    <View
      style={[styles.root, hasAction && styles.rootWithAction, { backgroundColor: palette.background }]}
      accessibilityRole="alert"
    >
      <View style={!hasAction && styles.iconTop}>
        <Icon name={icon} size={16} color={palette.accent} strokeWidth={2.1} />
      </View>

      <View style={[styles.textColumn, hasAction && styles.textColumnWithAction]}>
        {title && <Text style={styles.title}>{title}</Text>}
        <Text style={styles.text}>{text}</Text>
      </View>

      {hasAction && (
        <TouchableOpacity
          style={styles.action}
          onPress={onAction}
          disabled={isBusy}
          activeOpacity={0.7}
          accessibilityRole="button"
          // The spinner replaces the label, so the label names the action meanwhile.
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          accessibilityState={{ disabled: isBusy, busy: isBusy }}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={palette.accent} />
          ) : (
            <>
              {actionIcon && <Icon name={actionIcon} size={14} color={palette.accent} strokeWidth={2.1} />}
              <Text style={[styles.actionText, { color: palette.accent }]}>{actionLabel}</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

export default Banner;
