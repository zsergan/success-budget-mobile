import { useRef } from 'react';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';

import { Button, FormLayout, SpacesSheet } from '@components';
import BottomModal from '@components/Modals/BottomSheetModal/BottomSheetModal';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { selectSpaces } from '@redux/state/space/selectors';
import { activateSpace } from '@redux/state/space/thunks';
import { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';

interface Props extends RootStackScreenProps<ScreenNames.SPACE_ACCESS_LOST_SCREEN> {}

// Instead of the tabs while no space is selected after the selected one was lost; choosing a space ends it.
const SpaceAccessLostScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const lostSpace = useAppSelector((state) => state.space.lostSpace);
  const spaces = useAppSelector(selectSpaces);
  const sheetRef = useRef<BottomSheetModal>(null);
  const hasOtherSpaces = spaces.length > 0;
  const name = lostSpace?.name ? `“${lostSpace.name}”` : 'this space';

  const createSpace = () => {
    sheetRef.current?.dismiss();
    navigation.navigate(ScreenNames.CREATE_SPACE_SCREEN);
  };

  return (
    <>
      <FormLayout
        title={hasOtherSpaces ? 'You no longer have access to this space' : `You no longer have access to ${name}`}
        description={
          hasOtherSpaces
            ? `The owner removed you from ${name}, or the space was deleted. Your other spaces are still available.`
            : 'You don’t have any other spaces yet. Create one, or join one with an invitation code.'
        }
        illustration={{ icon: 'lock', tone: 'neutral' }}
        action={
          hasOtherSpaces ? (
            <Button title="Switch space" size="lg" onPress={() => sheetRef.current?.present()} />
          ) : (
            <>
              <Button title="Create a space" size="lg" onPress={createSpace} />
              <Button
                title="Join a space"
                variant="secondary"
                size="lg"
                onPress={() => navigation.navigate(ScreenNames.ACCEPT_INVITE_SCREEN)}
              />
            </>
          )
        }
      >
        {null}
      </FormLayout>

      <BottomModal ref={sheetRef} dynamicSizing>
        <SpacesSheet
          spaces={spaces}
          currentSpaceId={null}
          onSelect={(spaceId) => {
            sheetRef.current?.dismiss();
            dispatch(activateSpace(spaceId));
          }}
          onCreateNew={createSpace}
        />
      </BottomModal>
    </>
  );
};

export default SpaceAccessLostScreen;
