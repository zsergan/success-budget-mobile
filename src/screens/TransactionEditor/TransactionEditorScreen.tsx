import { useCallback, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import type { Edge } from 'react-native-safe-area-context';

import ConfirmationSheet from '@components/ConfirmationSheet/ConfirmationSheet';
import BottomModal from '@components/Modals/BottomSheetModal/BottomSheetModal';
import ScreenFrame from '@components/ScreenFrame/ScreenFrame';
import DatePanel from '@screens/TransactionEditor/components/DatePanel/DatePanel';
import useFlowClose from '@components/TransactionFlow/hooks/useFlowClose';
import useFlowConfirmation from '@components/TransactionFlow/hooks/useFlowConfirmation';
import useFlowSave from './hooks/useFlowSave';
import TransactionEditor from '@screens/TransactionEditor/components/TransactionEditor/TransactionEditor';
import useTransactionDelete from '@components/TransactionFlow/useTransactionDelete';
import { useSheetPresence } from '@hooks';
import { useAppDispatch } from '@redux/hooks';
import { hasOpenSave, hasUnsavedChanges } from '@redux/state/transactionFlow/selectors';
import { dateOpened, panelClosed, todayChanged } from '@redux/state/transactionFlow/slice';
import { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import CategoryCreationSheet from './components/CategoryCreation/CategoryCreationSheet';
import useCategoryCreation from './components/CategoryCreation/useCategoryCreation';
import removeRoute from './hooks/removeRoute';
import useEditorFlow from './hooks/useEditorFlow';
import usePickerDelay from './hooks/usePickerDelay';
import useToday from './hooks/useToday';

import styles from './style';

// The form's own footer keeps the bottom inset, and drops it above the keyboard.
const EDGES: Edge[] = ['top', 'left', 'right'];

interface Props extends RootStackScreenProps<ScreenNames.TRANSACTION_EDITOR_SCREEN> {}

// Shows the form of the flow it was opened for; the flow owns the draft, so the route stays the same one when the
// draft is replaced by the latest version or a recovered create turns into an edit.
const TransactionEditorScreen = ({ navigation, route }: Props) => {
  const dispatch = useAppDispatch();
  const { spaceId } = route.params;
  const { flow, getFlow: getOwnFlow } = useEditorFlow(spaceId);
  const save = useFlowSave();
  const { lock: confirmLock, confirmation } = useFlowConfirmation();
  const { back } = useFlowClose(confirmLock);
  const { requestDelete, retryDelete } = useTransactionDelete(confirmLock, { leavesScreen: true });

  // The form stays on screen while the route animates away after the flow left it.
  const [lastFlow, setLastFlow] = useState(flow);
  if (flow && flow !== lastFlow) setLastFlow(flow);
  const shown = flow ?? lastFlow;

  // The date picker is a sheet over the form; what it showed stays in it while it closes.
  const picking = flow?.view.name === 'date' ? flow.view.pending : null;
  const [lastPicking, setLastPicking] = useState(picking);
  if (picking !== null && picking !== lastPicking) setLastPicking(picking);
  const { ref: dateSheetRef, settleDismiss: settleDateDismiss } = useSheetPresence(picking !== null);

  // The form acts on a tap only while nothing covers it and no write runs.
  const getIdleFlow = useCallback(() => {
    const current = getOwnFlow();
    const isIdle = current && !current.isSaving && current.view.name !== 'date';

    return isIdle && navigation.isFocused() ? current : null;
  }, [getOwnFlow, navigation]);

  const delay = usePickerDelay(flow?.draftId);
  const category = useCategoryCreation({ getIdleFlow, runDelayed: delay.run });
  const getFreeFlow = () => (category.isOpen() ? null : getIdleFlow());

  // iOS cannot hold a back swipe, only snap the form back after it, so while there is something to ask the swipe is
  // off and Back asks; otherwise both leave at once and tell the flow on the way out.
  const mustAsk =
    !!flow &&
    (flow.isSaving ||
      flow.view.name === 'date' ||
      hasUnsavedChanges(flow) ||
      hasOpenSave(flow) ||
      category.opening !== null ||
      confirmation !== null);
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !mustAsk });
  }, [navigation, mustAsk]);

  usePreventRemove(mustAsk, () => {
    if (category.isOpen()) category.close();
    else back();
  });
  useEffect(
    () =>
      navigation.addListener('beforeRemove', () => {
        if (!mustAsk && getOwnFlow()) back();
      }),
    [navigation, mustAsk, getOwnFlow, back],
  );

  // A new transaction dated today by default stays on today past midnight and after a return to the app.
  const today = useToday();
  useEffect(() => {
    dispatch(todayChanged({ today }));
  }, [dispatch, today]);

  // After the guard above has let go: a flow that ended or left the form takes this route with it, also when that
  // was not the user's doing (a space switch, lost access). Whatever else is on the stack stays, in focus if it was.
  useEffect(() => {
    if (!flow && navigation.getState().routes.some(({ key }) => key === route.key)) removeRoute(navigation, route.key);
  }, [flow, navigation, route.key]);

  // The full list goes with the keyboard closed, so the form comes back without it.
  const openCategories = () => {
    if (!getFreeFlow()) return;

    delay.cancel();
    Keyboard.dismiss();
    navigation.navigate(ScreenNames.TRANSACTION_CATEGORIES_SCREEN, { spaceId });
  };

  // Opens for the draft it was asked on, if the form is still the one in front once the keyboard has gone.
  const openDate = () => {
    const draftId = getFreeFlow()?.draftId;
    if (draftId === undefined) return;

    delay.run(() => {
      if (getFreeFlow()?.draftId === draftId) dispatch(dateOpened());
    });
  };

  // A swipe or the backdrop is a Cancel: the draft keeps its date.
  const handleDateDismiss = () => {
    if (settleDateDismiss() && getOwnFlow()?.view.name === 'date') dispatch(panelClosed());
  };

  const isEdit = !!shown?.saved;

  return (
    <ScreenFrame
      edges={EDGES}
      header={
        shown?.draft
          ? {
              title: isEdit ? 'Edit transaction' : 'New transaction',
              onBack: shown.isSaving ? undefined : back,
              backLabel: isEdit ? 'Back to details' : 'Back',
            }
          : undefined
      }
    >
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {shown?.draft && (
          <TransactionEditor
            flow={{ ...shown, draft: shown.draft }}
            onSave={save}
            onOpenCategories={openCategories}
            onOpenDate={openDate}
            onCreateCategory={category.open}
            onDelete={() => shown.saved && requestDelete(shown.saved)}
            onRetryDelete={() => shown.saved && retryDelete(shown.saved)}
          />
        )}
      </KeyboardAvoidingView>

      <BottomModal ref={dateSheetRef} fitContent handlesBackPress onDismiss={handleDateDismiss}>
        {lastPicking !== null && (
          <DatePanel pending={picking ?? lastPicking} onCancel={() => dispatch(panelClosed())} />
        )}
      </BottomModal>

      <CategoryCreationSheet creation={category} />

      <ConfirmationSheet confirmation={confirmation} />
    </ScreenFrame>
  );
};

export default TransactionEditorScreen;
