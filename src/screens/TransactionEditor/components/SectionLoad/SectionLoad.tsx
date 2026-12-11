import { ActivityIndicator, View } from 'react-native';

import SectionError from '@components/SectionError/SectionError';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

export type ListLoad = 'loading' | 'failed' | 'ready';

// A list the form picks from is ready only with data for its current space; a failed first load is not an empty one.
export const listLoad = ({ currentData, isError }: { currentData?: unknown; isError: boolean }): ListLoad =>
  currentData !== undefined ? 'ready' : isError ? 'failed' : 'loading';

interface Props {
  load: Exclude<ListLoad, 'ready'>;
  // What did not load, e.g. "categories".
  name: string;
  onRetry: () => void;
}

const SectionLoad = ({ load, name, onRetry }: Props) => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);

  if (load === 'loading') {
    return (
      <View style={[styles.root, styles.loading]}>
        <ActivityIndicator size="small" color={colors.muted} accessibilityLabel={`Loading ${name}`} />
      </View>
    );
  }

  return (
    <SectionError
      text={`${name[0].toUpperCase()}${name.slice(1)} didn’t load. Your entries are kept.`}
      onRetry={onRetry}
      retryAccessibilityLabel={`Retry loading ${name}`}
    />
  );
};

export default SectionLoad;
