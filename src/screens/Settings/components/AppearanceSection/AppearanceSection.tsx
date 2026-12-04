import { Text, View } from 'react-native';

import { useThemePreference, useThemedStyles } from '@hooks';
import ThemeRow from '../ThemeRow/ThemeRow';

import createStyles from './style';

// The theme switch on its own, without a card around it.
const AppearanceSection = () => {
  const styles = useThemedStyles(createStyles);
  const { preference, setThemePreference } = useThemePreference();

  return (
    <View style={styles.section}>
      <Text style={styles.label} accessibilityRole="header">
        Appearance
      </Text>
      <ThemeRow preference={preference} onChange={setThemePreference} />
      <Text style={styles.note}>System follows your device setting.</Text>
    </View>
  );
};

export default AppearanceSection;
