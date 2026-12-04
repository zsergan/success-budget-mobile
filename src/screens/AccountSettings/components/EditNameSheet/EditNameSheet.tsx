import { useEffect, useState } from 'react';
import type { TextInput } from 'react-native';
import { Text, TouchableOpacity, View } from 'react-native';
import { Controller } from 'react-hook-form';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner, Button, ConfirmationSheet, Icon, Input } from '@components';
import BottomModal from '@components/Modals/BottomSheetModal/BottomSheetModal';
import { useSheetPresence, useTheme, useThemedStyles } from '@hooks';
import theme from '@shared/theme';
import useEditNameForm, { NAME_MAX_LENGTH } from './useEditNameForm';

import createStyles from './style';

interface FormProps {
  savedName: string;
  onSaved: () => void;
  onCloseRequest: () => void;
  onStateChange: (state: FormState) => void;
}

interface FormState {
  isChanged: boolean;
  isSaving: boolean;
}

// The sheet's input, so the sheet rises above the keyboard.
const SheetTextInput = BottomSheetTextInput as unknown as typeof TextInput;

const EditNameForm = ({ savedName, onSaved, onCloseRequest, onStateChange }: FormProps) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const { control, onSubmit, isSaving, failure, isChanged, isSaveDisabled } = useEditNameForm(savedName, onSaved);

  useEffect(() => onStateChange({ isChanged, isSaving }), [onStateChange, isChanged, isSaving]);

  return (
    <View style={[styles.content, { paddingBottom: Math.max(bottom, theme.spacing.lg) }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Edit name
        </Text>
        {!isSaving && (
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onCloseRequest}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
          >
            <Icon name="close" size={14} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      {failure && (
        <Banner
          variant="card"
          tone="warn"
          icon={failure.kind === 'connection' ? 'offline' : 'alert'}
          title="Couldn’t save your name"
          text={
            failure.kind === 'connection'
              ? 'What you typed is kept. Check your connection and try again.'
              : `${failure.text} What you typed is kept.`
          }
          actionLabel="Retry"
          isBusy={isSaving}
          onAction={onSubmit}
        />
      )}

      <Controller
        name="name"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Input
            variant="outlined"
            label="NAME"
            accessibilityLabel="Name"
            iconLeft="user"
            placeholder="Your name"
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            returnKeyType="done"
            maxLength={NAME_MAX_LENGTH + 20}
            editable={!isSaving}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            onSubmitEditing={() => !isSaveDisabled && onSubmit()}
            error={error?.message}
            textInputComponent={SheetTextInput}
          />
        )}
      />

      <Button
        title="Save changes"
        busyTitle="Saving…"
        size="lg"
        isLoading={isSaving}
        disabled={isSaveDisabled}
        onPress={onSubmit}
      />
    </View>
  );
};

interface Props {
  isVisible: boolean;
  savedName: string;
  onClose: () => void;
}

// Saving the name happens here alone. Closing with an edit asks first; a save in flight can't be closed.
const EditNameSheet = ({ isVisible, savedName, onClose }: Props) => {
  const { ref, settleDismiss } = useSheetPresence(isVisible);
  const [opening, setOpening] = useState(0);
  const [wasVisible, setWasVisible] = useState(isVisible);
  const [isAskingDiscard, setAskingDiscard] = useState(false);
  const [state, setState] = useState<FormState>({ isChanged: false, isSaving: false });

  if (isVisible !== wasVisible) {
    setWasVisible(isVisible);
    if (isVisible) {
      setOpening((count) => count + 1);
      setState({ isChanged: false, isSaving: false });
    }
  }

  const requestClose = () => {
    if (state.isSaving) return;
    if (state.isChanged) setAskingDiscard(true);
    else onClose();
  };

  return (
    <>
      <BottomModal
        ref={ref}
        fitContent
        isDismissible={!state.isSaving}
        shouldKeepOpen={() => state.isChanged}
        onKeptOpen={() => setAskingDiscard(true)}
        onBackdropPress={requestClose}
        onDismiss={() => {
          if (settleDismiss()) onClose();
        }}
      >
        <EditNameForm
          key={opening}
          savedName={savedName}
          onSaved={onClose}
          onCloseRequest={requestClose}
          onStateChange={setState}
        />
      </BottomModal>

      <ConfirmationSheet
        confirmation={
          isAskingDiscard
            ? {
                title: 'Discard changes?',
                description: 'Your new name won’t be saved. The saved name stays as it was.',
                primaryAction: {
                  label: 'Discard',
                  tone: 'danger',
                  onPress: () => {
                    setAskingDiscard(false);
                    onClose();
                  },
                },
                secondaryAction: { label: 'Keep editing', onPress: () => setAskingDiscard(false) },
                onCancel: () => setAskingDiscard(false),
              }
            : null
        }
      />
    </>
  );
};

export default EditNameSheet;
