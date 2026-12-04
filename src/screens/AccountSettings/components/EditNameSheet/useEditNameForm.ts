import { useState } from 'react';
import * as yup from 'yup';
import { useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import type { ErrorResponse } from '@api/dto';
import { useSingleSubmit } from '@hooks';
import { useUpdateProfileMutation } from '@redux/state/profile/api';
import { getErrorMessage } from '@shared/utils';

// The backend's limit, counted after trimming.
export const NAME_MAX_LENGTH = 255;

const schema = yup.object().shape({
  name: yup
    .string()
    .default('')
    .test('present', 'Enter your name.', (value) => !!value?.trim())
    .test(
      'length',
      `Use ${NAME_MAX_LENGTH} characters or fewer.`,
      (value) => (value ?? '').trim().length <= NAME_MAX_LENGTH,
    ),
});

type FormData = yup.InferType<typeof schema>;

export type NameSaveFailure = { kind: 'connection' } | { kind: 'refused'; text: string };

export const failureOf = (error: ErrorResponse): NameSaveFailure =>
  error.statusCode === 0 || error.statusCode >= 500
    ? { kind: 'connection' }
    : { kind: 'refused', text: getErrorMessage(error) };

const useEditNameForm = (savedName: string, onSaved: () => void) => {
  const [updateProfile, { isLoading: isSaving }] = useUpdateProfileMutation();
  const [failure, setFailure] = useState<NameSaveFailure | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<FormData>({
    defaultValues: { name: savedName },
    resolver: yupResolver(schema),
    mode: 'onChange',
  });
  const name = useWatch({ control, name: 'name' }) ?? '';
  const trimmed = name.trim();
  const isSavable = trimmed !== savedName.trim() && !!trimmed && trimmed.length <= NAME_MAX_LENGTH;

  const save = async ({ name: value }: FormData) => {
    setFailure(null);
    try {
      await updateProfile({ name: value.trim() }).unwrap();
      onSaved();
    } catch (caught) {
      const error = caught as ErrorResponse;
      // The session ended meanwhile: this sheet is going with it.
      if (error.isStale) return;
      if (error.statusCode === 400) setError('name', { message: 'Enter your name.' });
      else setFailure(failureOf(error));
    }
  };

  const submit = useSingleSubmit(() => handleSubmit(save)());
  const onSubmit = () => void submit(undefined);

  return {
    control,
    onSubmit,
    isSaving,
    failure,
    // Anything typed that differs from the saved name is worth asking about before it is thrown away.
    isChanged: formState.isDirty && name !== savedName,
    isSaveDisabled: !isSavable || isSaving,
  };
};

export default useEditNameForm;
