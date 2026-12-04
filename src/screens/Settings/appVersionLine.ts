import * as Application from 'expo-application';

// Expo Go reports its own version and build, never this app's.
const EXPO_GO_ID = 'host.exp.Exponent';

interface AppMetadata {
  applicationId: string | null;
  version: string | null;
  build: string | null;
  isDevelopment: boolean;
}

export const versionLineOf = ({ applicationId, version, build, isDevelopment }: AppMetadata) => {
  if (applicationId !== EXPO_GO_ID && version && build) return `Success Budget ${version} · build ${build}`;

  return isDevelopment ? 'Success Budget · development build' : 'Success Budget';
};

// The installed binary's own version and build, as EAS set them; nothing here is typed in by hand.
export const appVersionLine = () =>
  versionLineOf({
    applicationId: Application.applicationId,
    version: Application.nativeApplicationVersion,
    build: Application.nativeBuildVersion,
    isDevelopment: __DEV__,
  });
