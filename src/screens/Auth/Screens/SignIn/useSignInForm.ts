import { useEffect, useRef, useState } from 'react';
import * as yup from 'yup';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import { useAppDispatch } from '@redux/hooks';
import { loginMe } from '@redux/state/auth/thunks';
import emailSchema from '@screens/Auth/validation/emailSchema';
import { useSingleSubmit } from '@hooks';
import { ApiErrorCode } from '@api/dto';
import { managePendingDeletion } from '@redux/state/accountDeletion/thunks';
import type { SignInFailure, SignInField } from './signInFailure';
import { getFailureFields, getSignInFailure } from './signInFailure';

// Sign-up's stronger password rule is not checked here: accounts made under the older min(6) must still sign in.
const schema = yup.object().shape({
  email: emailSchema,
  password: yup.string().required('Enter your password.').min(6, 'A password is at least 6 characters.'),
});

interface FormData {
  email: string;
  password: string;
}

// `prefill`: the address to sign in with after recovery or after the app signed out on its own, the password empty.
// `isAfterRecovery`: a pending account then hears that its new password works and its deletion is still scheduled.
const useSignInForm = (prefill?: { email: string }, isAfterRecovery = false) => {
  const dispatch = useAppDispatch();
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const editedSinceSubmit = useRef(new Set<SignInField>());

  const {
    control,
    handleSubmit,
    watch,
    setFocus,
    getValues,
    setValue,
    formState: { isSubmitting, isValid },
  } = useForm({
    resolver: yupResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  useEffect(() => {
    const subscription = watch((_, { name }) => {
      if (!name) return;

      editedSinceSubmit.current.add(name);
      setFailure((current) => (current && getFailureFields(current).includes(name) ? null : current));
    });

    return () => subscription.unsubscribe();
  }, [watch]);

  // Back from recovery: the address it reset, with the old password gone.
  useEffect(() => {
    if (!prefill) return;

    setFailure(null);
    setValue('email', prefill.email, { shouldValidate: true });
    setValue('password', '');
  }, [prefill, setValue]);

  // Recovery starts from the address typed here, but only a complete one.
  const getRecoveryEmail = () => {
    const email = getValues('email').trim();

    return emailSchema.isValidSync(email) ? email : undefined;
  };

  const attempt = async ({ email, password }: FormData, isRepeat: boolean): Promise<void> => {
    editedSinceSubmit.current.clear();
    const result = await dispatch(loginMe({ email, password }));

    if (loginMe.rejected.match(result)) {
      // The password was right, but the account waits for deletion: it is managed with a deletion session instead.
      if (result.payload?.code === ApiErrorCode.ACCOUNT_DELETION_PENDING) {
        const opened = await dispatch(
          managePendingDeletion({ email, password, entry: isAfterRecovery ? 'recovered' : 'signIn' }),
        );

        if (opened.kind === 'opened') return;
        // The deletion was cancelled meanwhile: the account signs in as usual.
        if (opened.kind === 'notPending') return isRepeat ? undefined : attempt({ email, password }, true);
        setFailure(getSignInFailure(opened.error));
        return;
      }

      const next = getSignInFailure(result.payload);
      const isOutdated = next && getFailureFields(next).some((field) => editedSinceSubmit.current.has(field));

      setFailure(isOutdated ? null : next);
    }
  };

  const login = (data: FormData) => attempt(data, false);

  const onSubmit = useSingleSubmit(login);

  return {
    control,
    onSubmit: handleSubmit(onSubmit),
    isSubmitting,
    isSubmitDisabled: !isValid,
    failure,
    focusField: setFocus,
    getRecoveryEmail,
  };
};

export default useSignInForm;
