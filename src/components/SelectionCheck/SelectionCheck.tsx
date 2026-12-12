import { View } from 'react-native';

import Icon from '@components/Icon/Icon';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

interface Props {
  // The surface around the tile, so the badge stands apart from it; the page background by default.
  gapColor?: string;
}

// The check on a selected category tile, with the tile's 2-pt ring in the text colour: it shows on a tile of any colour.
const SelectionCheck = ({ gapColor }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.check, gapColor !== undefined && { borderColor: gapColor }]}>
      <Icon name="check" size={11} color={colors.bg} strokeWidth={3} />
    </View>
  );
};

export default SelectionCheck;
