import { Pressable, Text, View } from 'react-native';

import type { LimitModel, LimitsModel } from '@api/models';
import { SectionTitle, TinyButton } from '@components';
import { useTheme, useThemedStyles } from '@hooks';
import type { HomeLimits } from '@screens/Home/homeFigures';
import { homeLimitDaysLeft, homeLimitGap, homeMoneyInline } from '@screens/Home/homeFigures';
import type { LimitStatusLevel } from '@shared/utils';
import { getLimitStatus } from '@shared/utils';

import createStyles from './style';

interface Props {
  limits: HomeLimits;
  period: LimitsModel['period'];
  currencyCode?: string;
  isHidden: boolean;
  onOpen: () => void;
}

const limitName = ({ name, categories }: LimitModel) => name ?? categories[0]?.name ?? 'Limit';

// How much of this month's limits is left: the monthly total, or the category limits closest to their amount.
const LimitsOverview = ({ limits, period, currencyCode, isHidden, onOpen }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const barColor = (level: LimitStatusLevel) => ({ ok: colors.ok, near: colors.accent, over: colors.danger })[level];
  const money = (amount: string) => homeMoneyInline(amount, currencyCode, isHidden);

  const total = () => {
    if (limits.kind !== 'total') return null;

    const { limit } = limits;
    const status = getLimitStatus(limit.spent, Number(limit.amount));
    const { isOver, gap } = homeLimitGap(limit);
    const daysLeft = homeLimitDaysLeft(period);
    const main = `${money(gap)} ${isOver ? 'over' : 'left'}`;
    const of = isOver ? money(limit.amount) : `of ${money(limit.amount)}`;
    const days = daysLeft === null ? null : daysLeft === 1 ? 'Last day' : `${daysLeft} days left`;

    return {
      label: `Monthly limit: ${main} ${of}, ${status.pctActual}% used${days ? `, ${days}` : ''}`,
      content: (
        <>
          <Text style={styles.label}>Monthly limit</Text>

          <View style={styles.totalLine}>
            <Text style={[styles.totalMain, isOver && styles.over]}>{main}</Text>
            <Text style={styles.totalOf}>{of}</Text>
          </View>

          <View style={[styles.track, styles.trackTotal]}>
            <View
              style={[
                styles.fill,
                styles.trackTotal,
                { width: `${status.pctClamped}%`, backgroundColor: barColor(status.level) },
              ]}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>{`${status.pctActual}% used`}</Text>
            {days && <Text style={[styles.footerText, daysLeft === 1 && styles.lastDay]}>{days}</Text>}
          </View>
        </>
      ),
    };
  };

  const categories = () => {
    if (limits.kind !== 'categories') return null;

    const rows = limits.rows.map((limit) => {
      const status = getLimitStatus(limit.spent, Number(limit.amount));

      return {
        limit,
        status,
        amount: `${money(limit.spent.toFixed(2))} of ${money(limit.amount)}`,
      };
    });

    return {
      label: `Limits: ${rows.map(({ limit, amount }) => `${limitName(limit)}, ${amount}`).join('; ')}`,
      content: rows.map(({ limit, status, amount }, index) => (
        <View key={limit.id} style={[styles.row, index > 0 && styles.rowSeparated]}>
          <View style={styles.rowLine}>
            <Text style={styles.rowName} numberOfLines={1}>
              {limitName(limit)}
            </Text>
            <Text style={[styles.rowAmount, status.level === 'over' && styles.over]}>{amount}</Text>
          </View>

          <View style={styles.track}>
            <View style={[styles.fill, { width: `${status.pctClamped}%`, backgroundColor: barColor(status.level) }]} />
          </View>
        </View>
      )),
    };
  };

  const shown = total() ?? categories();
  if (!shown) return null;

  return (
    <>
      <SectionTitle
        style={styles.title}
        title="Limits"
        button={<TinyButton title="See all" variant="link" accessibilityLabel="Limits: see all" onPress={onOpen} />}
      />

      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${shown.label}. Open Limits`}
      >
        {shown.content}
      </Pressable>
    </>
  );
};

export default LimitsOverview;
