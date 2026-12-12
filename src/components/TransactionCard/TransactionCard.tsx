import { useRef } from 'react';
import { ActivityIndicator, Pressable, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import type { TransactionModel } from '@api/models';
import { isInitialBalance } from '@api/models';
import useCategoryAppearance from '@hooks/useCategoryAppearance';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import { useAppSelector } from '@redux/hooks';
import { selectProfileId } from '@redux/state/profile/selectors';
import { selectIsPersonalSpace } from '@redux/state/space/selectors';
import { selectIsDeleting } from '@redux/state/transactionFlow/selectors';
import Icon from '../Icon/Icon';
import {
  assignmentLabel,
  formatAmount,
  formatMoneyAmount,
  formatRelativeDate,
  isOwnAssignment,
  keepTogether,
  MINUS,
  withCurrencySymbol,
} from '@shared/utils';
import { TransactionType } from '@shared/enums';

import createStyles from './style';

const LARGE_FONT_SCALE = 1.3;

// One swiped row at a time across every list: opening another closes it.
let openRow: SwipeableMethods | null = null;

interface CardEdges {
  top: boolean;
  bottom: boolean;
}

const ONLY_ROW: CardEdges = { top: true, bottom: true };

interface Props {
  transaction: TransactionModel;
  currencyCode?: string;
  isHighlighted?: boolean;
  // Home's hidden amounts: the row says what it is, not how much.
  isAmountHidden?: boolean;
  // `list` is a row inside a day's card; `overview` is Home's Recent row: a round icon, and the amount over its day in
  // a column of their own.
  layout?: 'list' | 'overview';
  // Which of its card's edges a list row meets: their corners are rounded, and only a row above another has a separator.
  edges?: CardEdges;
  // Names a list row's own date where no day header above it does; an overview row always names it.
  showsDay?: boolean;
  onPress?: (transaction: TransactionModel) => void;
  // Swiping left offers Delete; `onSettled` slides the row back once the confirmation closes.
  onDelete?: (transaction: TransactionModel, onSettled: () => void) => void;
}

const TransactionCard = ({
  transaction,
  currencyCode,
  isHighlighted = false,
  isAmountHidden = false,
  layout = 'list',
  edges = ONLY_ROW,
  showsDay = false,
  onPress,
  onDelete,
}: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const swipeRef = useRef<SwipeableMethods>(null);
  const isDeleting = useAppSelector((state) => selectIsDeleting(state, transaction.id));
  const isLargeText = useWindowDimensions().fontScale >= LARGE_FONT_SCALE;
  const isSystem = isInitialBalance(transaction);
  const isIncome = transaction.transactionType === TransactionType.INCOME && !isSystem;
  const categoryLook = useCategoryAppearance()(transaction.category.color);
  const selfId = useAppSelector(selectProfileId);
  const isPersonal = useAppSelector(selectIsPersonalSpace);
  const { description, assignment, author } = transaction;
  const isPersonGone = assignment.kind === 'member' && assignment.person.status !== 'member';
  // A personal space leaves its ordinary "You" unsaid; the whole space, nobody and anyone else are always named. A
  // starting balance is the space's history, not anyone's.
  const shownAssignment =
    isSystem || (isPersonal && isOwnAssignment(assignment, selfId)) ? null : assignmentLabel(assignment, selfId);
  const tag = isSystem ? 'Archived' : author.source === 'imported' ? 'Imported' : null;
  const isOverview = layout === 'overview';
  const day = isOverview
    ? formatRelativeDate(transaction.date, { withWeekday: true })
    : showsDay
      ? formatRelativeDate(transaction.date)
      : null;
  const metaDay = isOverview ? null : day;
  const hasMeta = !!(description || shownAssignment || metaDay);
  const sign = isSystem || isIncome ? '' : MINUS;
  const amount = keepTogether(
    isOverview
      ? isAmountHidden
        ? withCurrencySymbol(`${sign}••••`, currencyCode)
        : `${sign}${formatMoneyAmount(transaction.amount, currencyCode)}`
      : isAmountHidden
        ? `${sign}••••`
        : isSystem
          ? formatMoneyAmount(transaction.amount, currencyCode)
          : formatAmount(transaction.amount, transaction.transactionType, currencyCode),
  );

  const amountText = isDeleting ? (
    <ActivityIndicator size="small" color={colors.muted} />
  ) : (
    <Text
      style={[
        styles.amount,
        isOverview ? styles.amountOverview : styles.amountList,
        isIncome && (isOverview ? styles.incomeOverview : styles.income),
        isSystem && !isOverview && styles.amountSystem,
      ]}
    >
      {amount}
    </Text>
  );

  // Under large text the amount and its day move under the name together, rather than squeeze it.
  const figure = isOverview && (
    <View style={isLargeText ? styles.figureStacked : styles.figure}>
      {amountText}
      <Text style={styles.day}>{day}</Text>
    </View>
  );

  // A row being deleted stays put, dimmed, until the server answers.
  const card = (
    <Pressable
      style={({ pressed }) => [
        styles.root,
        isOverview ? styles.rootOverview : styles.rootList,
        isHighlighted && styles.rootHighlighted,
        pressed && (isOverview ? styles.rootPressed : styles.rootHighlighted),
        isDeleting && styles.rootBusy,
      ]}
      onPress={onPress && (() => onPress(transaction))}
      disabled={!onPress || isDeleting}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ busy: isDeleting }}
    >
      {/* A starting balance is the space's history, not a category's: it keeps a neutral mark. */}
      <View
        style={[
          styles.iconBox,
          isSystem ? styles.iconBoxSystem : { backgroundColor: categoryLook.tint },
          isOverview && styles.iconBoxRound,
        ]}
      >
        <Icon
          name={isSystem ? 'archive' : transaction.category.icon}
          size={19}
          color={isSystem ? colors.text : categoryLook.stroke}
          strokeWidth={1.7}
        />
      </View>

      <View style={styles.textColumn}>
        <View style={[styles.topLine, isLargeText && styles.lineStacked]}>
          <View style={[styles.titleRow, isOverview && isLargeText && styles.titleRowWrapped]}>
            <Text style={[styles.category, !isOverview && styles.categoryList]} numberOfLines={isLargeText ? 2 : 1}>
              {transaction.category.name}
            </Text>

            {tag && <Text style={[styles.tag, !isOverview && styles.tagList]}>{tag}</Text>}
          </View>

          {!isOverview && amountText}
        </View>

        {/* The day never shrinks; the description gives way first, then only an assignment past its share. */}
        {hasMeta && (
          <View style={[styles.metaLine, isLargeText && styles.metaLineWrapped]}>
            {description && (
              <Text style={[styles.meta, styles.description]} numberOfLines={1}>
                {description}
              </Text>
            )}

            {description && shownAssignment && <Text style={[styles.meta, styles.fixed]}>{' · '}</Text>}

            {shownAssignment && (
              <Text
                style={[
                  styles.meta,
                  description ? styles.assignmentBeside : styles.assignmentAlone,
                  isPersonGone && styles.metaFaint,
                ]}
                numberOfLines={1}
              >
                {shownAssignment}
              </Text>
            )}

            {metaDay && (
              <Text style={[styles.meta, styles.fixed]}>
                {`${description || shownAssignment ? ' · ' : ''}${metaDay}`}
              </Text>
            )}
          </View>
        )}

        {isLargeText && figure}
      </View>

      {!isLargeText && figure}
    </Pressable>
  );

  if (isOverview) return card;

  // The row's own part of its card. The clip sits inside the border, so a swiped row and its Delete keep the card's
  // hairline and corners.
  const clip = [styles.clip, edges.top && styles.clipTop, edges.bottom && styles.clipBottom];
  const content = [styles.content, edges.top && styles.contentTop, edges.bottom && styles.contentBottom];

  return (
    <View style={[styles.segment, edges.top && styles.segmentTop, edges.bottom && styles.segmentBottom]}>
      {!onDelete || isSystem ? (
        <View style={[clip, content]}>{card}</View>
      ) : (
        <ReanimatedSwipeable
          ref={swipeRef}
          enabled={!isDeleting}
          friction={2}
          rightThreshold={40}
          overshootRight={false}
          containerStyle={clip}
          childrenContainerStyle={content}
          onSwipeableWillOpen={() => {
            if (openRow !== swipeRef.current) openRow?.close();
            openRow = swipeRef.current;
          }}
          onSwipeableClose={() => {
            if (openRow === swipeRef.current) openRow = null;
          }}
          renderRightActions={() => (
            <TouchableOpacity
              style={styles.deleteAction}
              onPress={() => onDelete(transaction, () => swipeRef.current?.close())}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Delete"
            >
              <Icon name="trash" size={18} color={colors.onDanger} strokeWidth={2} />
              <Text style={styles.deleteActionText}>Delete</Text>
            </TouchableOpacity>
          )}
        >
          {card}
        </ReanimatedSwipeable>
      )}

      {!edges.bottom && <View style={styles.separator} />}
    </View>
  );
};

export default TransactionCard;
