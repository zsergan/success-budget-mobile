import 'react-native-gesture-handler';
import RootNavigator from '@navigation/RootNavigator';
import { Provider } from 'react-redux';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary, ThemeProvider, ToastProvider } from '@components';
import store from '@redux/Store';
import { retryDeletedAccountCleanup } from '@redux/state/accountDeletion/cleanup';

// Hidden once the first screen is ready (RootNavigator) or on a crash (ErrorBoundary).
SplashScreen.preventAutoHideAsync();

// What an earlier run couldn't remove of a deleted account's data; no other account's data is touched.
void retryDeletedAccountCleanup();

// The theme sits above everything, the crash screen included, and outlives sessions and spaces.
const App = () => (
  <ThemeProvider>
    <ErrorBoundary>
      <SafeAreaProvider>
        <Provider store={store}>
          <ToastProvider>
            <RootNavigator />
          </ToastProvider>
        </Provider>
      </SafeAreaProvider>
    </ErrorBoundary>
  </ThemeProvider>
);

export default App;
