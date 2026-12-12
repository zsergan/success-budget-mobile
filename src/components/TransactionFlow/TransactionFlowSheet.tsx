import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import ConfirmationSheet from '@components/ConfirmationSheet/ConfirmationSheet';
import BottomModal from '@components/Modals/BottomSheetModal/BottomSheetModal';
import { useBackPress, useSheetPresence } from '@hooks';
import { useAppDispatch, useAppSelector, useAppStore } from '@redux/hooks';
import { hasOpenForm, selectTransactionFlow } from '@redux/state/transactionFlow/selectors';
import type { TransactionFlow } from '@redux/state/transactionFlow/slice';
import { anotherStarted, autoCloseRestarted, autoCloseStopped, closed } from '@redux/state/transactionFlow/slice';
import { whereSaved } from '@redux/state/transactionFlow/selection';
import { checkFlowRecord, openTransactionDetails } from '@redux/state/transactionFlow/thunks';
import { ScreenNames } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';
import { afterKeyboardHides, deviceToday } from '@shared/utils';
import CreatedConfirmation from './CreatedConfirmation/CreatedConfirmation';
import useAssignmentDefaults from './hooks/useAssignmentDefaults';
import useEditorRoute from './hooks/useEditorRoute';
import useFlowClose from './hooks/useFlowClose';
import useFlowConfirmation from './hooks/useFlowConfirmation';
import useTransactionDelete from './useTransactionDelete';
import RecordGone from './RecordGone/RecordGone';
import TransactionDetails from './TransactionDetails/TransactionDetails';

// The one sheet for a transaction's details and a new one's confirmation. Its content follows the flow's view, so
// moving between views never stacks a second sheet, and ending the flow (also on a logout or a space switch) dismisses
// it. The form is a screen: the sheet goes before that opens, and comes back only once it has left the stack.
const TransactionFlowSheet = () => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const flow = useAppSelector(selectTransactionFlow);
  const { lock: confirmLock, confirmation } = useFlowConfirmation();
  const { requestClose, back } = useFlowClose(confirmLock);
  const { requestDelete, retryDelete, undoCreate: deleteCreated } = useTransactionDelete(confirmLock);
  const { forAnother } = useAssignmentDefaults();

  // The content stays on screen while the sheet animates away after the flow ended.
  const sheetFlow = flow && !hasOpenForm(flow) ? flow : null;
  const [lastFlow, setLastFlow] = useState<TransactionFlow | null>(sheetFlow);
  if (sheetFlow && sheetFlow !== lastFlow) setLastFlow(sheetFlow);
  const shown = sheetFlow ?? lastFlow;

  const [isSheetUp, setSheetUp] = useState(false);
  const isEditorOpen = useEditorRoute(isSheetUp);
  // Another screen over the app's own (an invitation) keeps the sheet back until the app's screen is in front again.
  const isFocused = useIsFocused();
  const canShow = !!sheetFlow && !isEditorOpen && isFocused;
  // The editor may leave with the keyboard still up; a sheet presented as it goes would stay risen.
  const [isKeyboardGone, setKeyboardGone] = useState(false);
  useEffect(() => {
    if (!canShow) return;

    const cancel = afterKeyboardHides(() => setKeyboardGone(true));
    return () => {
      cancel?.();
      setKeyboardGone(false);
    };
  }, [canShow]);

  const isVisible = canShow && isKeyboardGone;
  if (isVisible && !isSheetUp) setSheetUp(true);
  const { ref: sheetRef, settleDismiss, isDismissing } = useSheetPresence(isVisible);

  // A new record's confirmation waited for the form to leave; it gets its whole time on screen, once per record.
  const createdDraftId = isVisible && flow?.view.name === 'created' ? flow.draftId : null;
  useEffect(() => {
    if (createdDraftId !== null) dispatch(autoCloseRestarted({ draftId: createdDraftId, now: Date.now() }));
  }, [dispatch, createdDraftId]);

  useBackPress(isVisible, back);

  // Open details may have changed elsewhere while the app was away; a form keeps its draft and meets a conflict on save.
  useEffect(() => {
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        wasInBackground = true;
      } else if (state === 'active' && wasInBackground) {
        wasInBackground = false;
        const current = selectTransactionFlow(store.getState());
        if (current?.view.name === 'details' && !current.isSaving && current.check !== 'pending') {
          void dispatch(checkFlowRecord());
        }
      }
    });

    return () => subscription.remove();
  }, [dispatch, store]);

  // Only a swipe closes the sheet on its own; one we dismissed ourselves is not a close request.
  const handleDismiss = useCallback(() => {
    setSheetUp(false);
    if (!settleDismiss()) return;

    const current = selectTransactionFlow(store.getState());
    if (current && !hasOpenForm(current)) dispatch(closed());
  }, [dispatch, store, settleDismiss]);

  // A swipe waits, like ✕ and the backdrop, for a running write or an open confirmation.
  const keepOpen = useCallback(() => {
    const current = selectTransactionFlow(store.getState());
    if (isDismissing() || !current || hasOpenForm(current)) return false;

    return current.isSaving || confirmLock.isLocked();
  }, [store, isDismissing, confirmLock]);

  // Undo deletes the record the create made, at the version it came back with.
  const undoCreate = () => {
    const current = selectTransactionFlow(store.getState());
    if (!current?.created || current.isSaving) return;

    void deleteCreated(current.created.transaction);
  };

  // Leaves the confirmation for the record: its details, over its row in its own period when the screen it was made
  // from shows another one, so the period it went to is in view.
  const leaveCreated = () => {
    const current = selectTransactionFlow(store.getState());
    if (!current?.created || current.isSaving) return;

    const { spaceId, created, selection } = current;
    const { id, date } = created.transaction;
    dispatch(closed());

    if (whereSaved(created.transaction, selection) === 'otherPeriod') {
      navigation.navigate(
        ScreenNames.HOME_SCREEN,
        selection?.origin === 'home'
          ? { screen: ScreenNames.HOME_TAB, params: { showMonth: { spaceId, month: date } } }
          : { screen: ScreenNames.TRANSACTIONS_TAB, params: { reveal: { spaceId, transactionId: id, date } } },
      );
    }
    dispatch(openTransactionDetails({ spaceId, transaction: created.transaction }));
  };

  const renderView = () => {
    if (!shown) return null;

    switch (shown.view.name) {
      case 'details':
        return shown.saved ? (
          <TransactionDetails
            flow={{ ...shown, saved: shown.saved }}
            onClose={requestClose}
            onDelete={() => shown.saved && requestDelete(shown.saved)}
            onRetryDelete={() => shown.saved && retryDelete(shown.saved)}
          />
        ) : null;
      case 'gone':
        return <RecordGone onClose={requestClose} />;
      case 'created':
        return shown.created ? (
          <CreatedConfirmation
            flow={{ ...shown, created: shown.created }}
            onUndo={undoCreate}
            onView={leaveCreated}
            onAddAnother={() =>
              dispatch(
                anotherStarted({
                  today: deviceToday(),
                  assignment: forAnother(shown.spaceId, shown.draft?.assignment ?? null),
                }),
              )
            }
            onDone={requestClose}
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <>
      <BottomModal
        ref={sheetRef}
        fitContent
        onHandleTouch={() => {
          if (flow?.view.name === 'created') dispatch(autoCloseStopped({ draftId: flow.draftId }));
        }}
        isDismissible={!flow?.isSaving}
        shouldKeepOpen={keepOpen}
        onBackdropPress={requestClose}
        handlesBackPress
        onDismiss={handleDismiss}
      >
        {renderView()}
      </BottomModal>

      <ConfirmationSheet confirmation={confirmation} />
    </>
  );
};

export default TransactionFlowSheet;
