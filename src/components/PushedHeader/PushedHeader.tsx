import type { ReactNode, RefObject } from 'react';
import type { View as ViewType } from 'react-native';
import { Text, View } from 'react-native';

import TinyButton from '@components/Buttons/TinyButton/TinyButton';
import GlassHeader from '@components/GlassHeader/GlassHeader';
import useLayout from '@hooks/useLayout';
import useThemedStyles from '@hooks/useThemedStyles';
import { screenPadding } from '@shared/layout';

import createStyles, { BACK_HIT_SLOP } from './style';

export interface PushedHeaderProps {
  title: string;
  // Left out while the screen cannot be left (a write runs): Back stays in place, dimmed.
  onBack?: () => void;
  backLabel?: string;
  // At most one: a short count or a single control. It keeps its size; only the title grows with the text size.
  trailing?: ReactNode;
  // The screen's side inset, so Back lines up with its content.
  sideInset?: number;
  // Controls under the row in the same glass (search, a segmented control); the content starts below them.
  accessory?: ReactNode;
  // Their height at the default text size, so the first frame already clears them.
  accessoryEstimate?: number;
}

interface Props extends PushedHeaderProps {
  rowsHeight: number;
  onRowsHeight: (height: number) => void;
  // Android: the screen's content, which the header blurs.
  blurTarget?: RefObject<ViewType | null>;
}

// The header of a screen pushed over a tab (Foundation → Pushed screen header): Back and an inline title, pinned over
// the status bar with the tab headers' material while the content scrolls under it. ScreenFrame draws it.
const PushedHeader = ({
  title,
  onBack,
  backLabel = 'Back',
  trailing,
  sideInset,
  accessory,
  rowsHeight,
  onRowsHeight,
  blurTarget,
}: Props) => {
  const styles = useThemedStyles(createStyles);
  const layout = useLayout();

  return (
    <GlassHeader
      testID="pushed-header"
      rowsHeight={rowsHeight}
      onRowsHeight={onRowsHeight}
      blurTarget={blurTarget}
      rowsStyle={[styles.rows, { paddingHorizontal: sideInset ?? screenPadding(layout) }]}
    >
      <View style={styles.row}>
        <TinyButton
          icon="back"
          size="lg"
          iconWrap={false}
          strokeWidth={2}
          hitSlop={BACK_HIT_SLOP}
          disabled={!onBack}
          accessibilityLabel={backLabel}
          onPress={onBack}
        />

        <Text style={styles.title} numberOfLines={layout.isLargeText ? 2 : 1} accessibilityRole="header">
          {title}
        </Text>

        {trailing && <View style={styles.trailing}>{trailing}</View>}
      </View>

      {accessory}
    </GlassHeader>
  );
};

export default PushedHeader;
