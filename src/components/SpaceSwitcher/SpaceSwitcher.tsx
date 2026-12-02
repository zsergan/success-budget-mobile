import { useRef } from 'react';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Text, TouchableOpacity, View } from 'react-native';

import BottomModal from '@components/Modals/BottomSheetModal/BottomSheetModal';
import Icon from '@components/Icon/Icon';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { selectCurrentSpace, selectCurrentSpaceId, selectSpaces } from '@redux/state/space/selectors';
import { activateSpace } from '@redux/state/space/thunks';
import { ScreenNames, SpaceType } from '@shared/enums';
import type { MainTabNavigationProp } from '@shared/types';

import SpacesSheet from './SpacesSheet';
import createStyles from './style';

interface Props {
  navigation: MainTabNavigationProp<ScreenNames.HOME_TAB>;
}

const SpaceSwitcher = ({ navigation }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const sheetRef = useRef<BottomSheetModal>(null);
  const dispatch = useAppDispatch();
  const spaces = useAppSelector(selectSpaces);
  const currentSpaceId = useAppSelector(selectCurrentSpaceId);
  const currentSpace = useAppSelector(selectCurrentSpace);

  const handleSelect = (spaceId: number) => {
    dispatch(activateSpace(spaceId));
    sheetRef.current?.dismiss();
  };

  const handleCreateNew = () => {
    sheetRef.current?.dismiss();
    navigation.navigate(ScreenNames.CREATE_SPACE_SCREEN);
  };

  if (!currentSpace) return null;

  return (
    <View style={styles.root}>
      <TouchableOpacity
        style={styles.touch}
        onPress={() => sheetRef.current?.present()}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityHint="Switch space"
      >
        <View style={styles.chip}>
          <View style={styles.chipIcon}>
            <Icon name={currentSpace.type === SpaceType.PERSONAL ? 'user' : 'users'} size={15} strokeWidth={1.8} />
          </View>

          <Text style={styles.chipName} numberOfLines={1}>
            {currentSpace.name}
          </Text>

          <View style={styles.chipBadge}>
            <Text style={styles.chipBadgeText}>{currentSpace.currency.code}</Text>
          </View>

          <Icon name="chevron-down" size={13} color={colors.muted} strokeWidth={2.1} />
        </View>
      </TouchableOpacity>

      <BottomModal ref={sheetRef} dynamicSizing>
        <SpacesSheet
          spaces={spaces}
          currentSpaceId={currentSpaceId}
          onSelect={handleSelect}
          onCreateNew={handleCreateNew}
        />
      </BottomModal>
    </View>
  );
};

export default SpaceSwitcher;
