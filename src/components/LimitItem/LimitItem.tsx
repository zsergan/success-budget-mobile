import { Text, TouchableOpacity, View } from 'react-native';

import type { LimitModel } from '@api/models';
import useCategoryAppearance from '@hooks/useCategoryAppearance';
import useLayout from '@hooks/useLayout';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import {
  categoryCountText,
  categoryPreview,
  formatCurrencyAmount,
  getDailyPace,
  getDaysLeftInMonth,
  getLimitStatus,
  getLimitStatusText,
  hexToRgba,
  limitDisplayName,
  sortLimitCategories,
} from '@shared/utils';
import Icon from '../Icon/Icon';
import ProgressBar from '../ProgressBar/ProgressBar';

import createStyles from './style';

interface Props {
  limit: LimitModel;
  currencyCode?: string;
  onPress?(): void;
}

const LimitItem = ({ limit, currencyCode, onPress }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { isLargeText } = useLayout();
  const { amount, spent } = limit;
  const categories = sortLimitCategories(limit.categories);
  const amountNumber = Number(amount);
  const status = getLimitStatus(spent, amountNumber);
  const daysLeft = getDaysLeftInMonth();
  const pace = getDailyPace(spent, amountNumber, daysLeft);
  const isGroup = categories.length > 1;

  const statusColor =
    status.level === 'over' ? colors.danger : status.level === 'near' ? colors.accentText : colors.text;
  const barColor = status.level === 'over' ? colors.danger : status.level === 'near' ? colors.accent : colors.ok;
  const appearanceOf = useCategoryAppearance();
  // A limit near or over its cap says so in place of its categories' colours; otherwise each glyph keeps its own.
  const warning = status.level === 'over' ? colors.danger : status.level === 'near' ? colors.accentText : null;
  const single = categories.length === 1 ? appearanceOf(categories[0].color) : null;
  const iconBg =
    status.level === 'over'
      ? hexToRgba(colors.danger, 0.1)
      : status.level === 'near'
        ? hexToRgba(colors.accent, 0.13)
        : (single?.tint ?? colors.track);
  const glyphColor = (index: number) => warning ?? appearanceOf(categories[index].color).stroke;

  const displayName = limitDisplayName(limit);
  const countText = categoryCountText(categories.length);
  const subtitle = isGroup ? `${countText} · ${categoryPreview(categories)}` : countText;
  const statusText = getLimitStatusText(spent, amountNumber, currencyCode);
  const paceText =
    status.level === 'over'
      ? `Day ${new Date().getDate()} of the month`
      : `${formatCurrencyAmount(pace, currencyCode)}/day`;

  const chevron = onPress && (
    <View style={styles.chevron}>
      <Icon name="chevron-right" size={14} color={colors.muted} strokeWidth={2} />
    </View>
  );

  return (
    <TouchableOpacity
      style={[styles.card, status.level === 'over' && styles.cardOver]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`View ${displayName} limit. ${countText}. ${statusText}`}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
          {isGroup ? (
            <View style={styles.miniIconGrid}>
              {categories.slice(0, 4).map((category, index) => (
                <View key={category.id} style={styles.miniIconCell}>
                  <Icon name={category.icon} size={14} color={glyphColor(index)} strokeWidth={2.2} />
                </View>
              ))}
            </View>
          ) : (
            <Icon
              name={categories[0]?.icon ?? 'limit'}
              size={20}
              color={categories[0] ? glyphColor(0) : (warning ?? colors.text)}
              strokeWidth={1.7}
            />
          )}
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.name} numberOfLines={2}>
            {displayName}
          </Text>

          <Text style={styles.sub} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>

        {/* Under large text the amounts take a row of their own, so the chevron stays beside the name. */}
        {isLargeText && chevron}

        <View style={styles.amountBlock}>
          <Text style={styles.spent}>{formatCurrencyAmount(spent, currencyCode)}</Text>

          <Text style={styles.cap}>{`of ${formatCurrencyAmount(amountNumber, currencyCode)}`}</Text>
        </View>

        {!isLargeText && chevron}
      </View>

      <ProgressBar percentage={status.pctClamped} color={barColor} />

      <View style={styles.bottomRow}>
        <View style={styles.statusRow}>
          {status.level !== 'ok' && (
            <Icon name={status.level === 'over' ? 'alert' : 'info'} size={13} color={statusColor} strokeWidth={2} />
          )}

          <Text style={[styles.statusText, { color: statusColor }]}>{statusText}</Text>
        </View>

        <Text style={styles.paceText}>{paceText}</Text>
      </View>
    </TouchableOpacity>
  );
};

export default LimitItem;
