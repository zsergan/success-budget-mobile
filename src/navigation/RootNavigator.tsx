import { useEffect, useMemo, useState } from 'react';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';

import { ToastHost } from '@components/Toast';
import {
  AcceptInviteScreen,
  AccountDeletedScreen,
  AccountSettingsScreen,
  CategoriesScreen,
  CategoryEditorScreen,
  ChangePasswordScreen,
  CreateSpaceScreen,
  DeleteAccountScreen,
  DeletionCancelledScreen,
  ForgotPasswordScreen,
  MembersScreen,
  NewPasswordScreen,
  PendingDeletionScreen,
  ResetCodeScreen,
  SignInScreen,
  SignUpScreen,
  SpaceAccessLostScreen,
  TransactionCategoriesScreen,
  TransactionEditorScreen,
  VerifyEmailScreen,
  LaunchScreen,
  WelcomeScreen,
} from '@screens';
import type { RootStackParamList } from '@shared/types';
import { usePendingWritesSync, useTheme } from '@hooks';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { selectAccountDeletion } from '@redux/state/accountDeletion/selectors';
import { selectLaunch } from '@redux/state/launch/selectors';
import { runLaunch } from '@redux/state/launch/thunks';
import { ScreenNames } from '@shared/enums';
import MainNavigator from './MainNavigator';
import useInvitationLinks from './useInvitationLinks';
import useSessionData from './useSessionData';
import useSignInNotice from './useSignInNotice';
import useToastRouteReporting from './useToastRouteReporting';

const Stack = createNativeStackNavigator<RootStackParamList>();

// Screens and transitions sit on the app's own background, the same as the launch screen's.
// The screens that open a launch phase (launch, Welcome, the app) replace the whole stack, so they fade in.
const phaseScreenOptions = { headerShown: false, animation: 'fade' } as const;

const RootNavigator = () => {
  const dispatch = useAppDispatch();
  const { phase, stage } = useAppSelector(selectLaunch);
  const isSignedIn = useAppSelector((state) => state.auth.isSignedIn);
  // Deletion management, or its outcome, replaces everything else; it loads nothing of the ordinary session.
  const deletionScreen = useAppSelector(selectAccountDeletion).screen;
  const { isReady: isThemeReady, scheme, colorTheme } = useTheme();
  const [hasDrawn, setHasDrawn] = useState(false);
  const { navigationRef, reportFocusedRoute } = useToastRouteReporting();
  useSessionData();
  usePendingWritesSync();

  useEffect(() => {
    dispatch(runLaunch());
  }, [dispatch]);

  const isReady = phase === 'ready' && deletionScreen === null;
  const isSpaceLost = useAppSelector((state) => state.space.lostSpace !== null);
  const { onNavigationReady } = useInvitationLinks(navigationRef, isReady);
  useSignInNotice(navigationRef, phase === 'welcome' && deletionScreen === null);

  // A sign-in from Welcome loads the session's required data the same way a cold start does.
  useEffect(() => {
    if (isSignedIn && phase === 'welcome') dispatch(runLaunch());
  }, [dispatch, isSignedIn, phase]);

  const navigationTheme = useMemo(() => {
    const { colors } = colorTheme;
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

    return {
      ...base,
      colors: {
        primary: colors.accent,
        background: colors.bg,
        card: colors.bg,
        text: colors.text,
        border: colors.hairline,
        notification: colors.danger,
      },
    };
  }, [scheme, colorTheme]);

  // The system launch screen stays up while the fonts and the theme preference load, so the first frame never swaps
  // its typeface or colors; once it is gone the app keeps drawing, a repeated attempt included.
  if (!hasDrawn && (!isThemeReady || (phase === 'running' && stage === 'resources'))) return null;

  return (
    <GestureHandlerRootView
      onLayout={() => {
        setHasDrawn(true);
        SplashScreen.hideAsync();
      }}
    >
      <BottomSheetModalProvider>
        <NavigationContainer
          ref={navigationRef}
          theme={navigationTheme}
          onReady={() => {
            reportFocusedRoute();
            onNavigationReady();
          }}
          onStateChange={reportFocusedRoute}
        >
          <Stack.Navigator screenOptions={{ animation: isReady ? 'slide_from_right' : 'slide_from_left' }}>
            {deletionScreen === 'pending' ? (
              <Stack.Screen
                name={ScreenNames.PENDING_DELETION_SCREEN}
                component={PendingDeletionScreen}
                options={phaseScreenOptions}
              />
            ) : deletionScreen === 'cancelled' ? (
              <Stack.Screen
                name={ScreenNames.DELETION_CANCELLED_SCREEN}
                component={DeletionCancelledScreen}
                options={phaseScreenOptions}
              />
            ) : deletionScreen === 'deleted' ? (
              <Stack.Screen
                name={ScreenNames.ACCOUNT_DELETED_SCREEN}
                component={AccountDeletedScreen}
                options={phaseScreenOptions}
              />
            ) : isReady ? (
              // Losing the selected space, or choosing another after that, starts this stack again from its first screen.
              <Stack.Group navigationKey={isSpaceLost ? 'spaceLost' : 'space'}>
                {isSpaceLost && (
                  <Stack.Screen
                    name={ScreenNames.SPACE_ACCESS_LOST_SCREEN}
                    component={SpaceAccessLostScreen}
                    options={phaseScreenOptions}
                  />
                )}
                <Stack.Screen name={ScreenNames.HOME_SCREEN} component={MainNavigator} options={phaseScreenOptions} />
                <Stack.Screen
                  name={ScreenNames.TRANSACTION_EDITOR_SCREEN}
                  component={TransactionEditorScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.TRANSACTION_CATEGORIES_SCREEN}
                  component={TransactionCategoriesScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.CATEGORIES_SCREEN}
                  component={CategoriesScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.CATEGORY_EDITOR_SCREEN}
                  component={CategoryEditorScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.CREATE_SPACE_SCREEN}
                  component={CreateSpaceScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.MEMBERS_SCREEN}
                  component={MembersScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.ACCEPT_INVITE_SCREEN}
                  component={AcceptInviteScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.ACCOUNT_SETTINGS_SCREEN}
                  component={AccountSettingsScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.CHANGE_PASSWORD_SCREEN}
                  component={ChangePasswordScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.DELETE_ACCOUNT_SCREEN}
                  component={DeleteAccountScreen}
                  options={{ headerShown: false }}
                />
              </Stack.Group>
            ) : phase === 'welcome' ? (
              <>
                <Stack.Screen
                  name={ScreenNames.WELCOME_SCREEN}
                  component={WelcomeScreen}
                  options={phaseScreenOptions}
                />
                <Stack.Screen
                  name={ScreenNames.SIGN_IN_SCREEN}
                  component={SignInScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.SIGN_UP_SCREEN}
                  component={SignUpScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.VERIFY_EMAIL_SCREEN}
                  component={VerifyEmailScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.FORGOT_PASSWORD_SCREEN}
                  component={ForgotPasswordScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.RESET_CODE_SCREEN}
                  component={ResetCodeScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name={ScreenNames.NEW_PASSWORD_SCREEN}
                  component={NewPasswordScreen}
                  options={{ headerShown: false }}
                />
              </>
            ) : (
              <Stack.Screen name={ScreenNames.LAUNCH_SCREEN} component={LaunchScreen} options={phaseScreenOptions} />
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </BottomSheetModalProvider>

      {/* After the sheets' portal host, so it draws above every sheet and its backdrop. */}
      <ToastHost />
    </GestureHandlerRootView>
  );
};

export default RootNavigator;
