import { useEffect } from 'react';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';

import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { signInNoticeTaken } from '@redux/state/auth/actions';
import { ScreenNames } from '@shared/enums';
import type { RootStackParamList } from '@shared/types';

// When the app signs out on its own with something to say (a password change, a lost answer, a session the server
// ended), Sign In opens over Welcome with the address kept, once; recovery started while signed in opens over it.
const useSignInNotice = (navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>, isActive: boolean) => {
  const dispatch = useAppDispatch();
  const notice = useAppSelector((state) => state.auth.signInNotice);

  useEffect(() => {
    if (!isActive || !notice || !navigationRef.isReady()) return;

    const routes = [
      { name: ScreenNames.WELCOME_SCREEN },
      { name: ScreenNames.SIGN_IN_SCREEN, params: { notice } },
      ...(notice.kind === 'recovery'
        ? [{ name: ScreenNames.FORGOT_PASSWORD_SCREEN, params: { email: notice.email } }]
        : []),
    ] as const;

    navigationRef.reset({ index: routes.length - 1, routes: [...routes] });
    dispatch(signInNoticeTaken());
  }, [dispatch, navigationRef, isActive, notice]);
};

export default useSignInNotice;
