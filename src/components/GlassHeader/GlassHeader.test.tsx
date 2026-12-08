import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';

import GlassHeader from './GlassHeader';
import useGlassHeader from './useGlassHeader';

const Screen = () => {
  const header = useGlassHeader(44);

  return (
    <>
      <Text testID="content-top">{header.contentTop}</Text>
      <GlassHeader testID="header" rowsHeight={header.rowsHeight} onRowsHeight={header.onRowsHeight}>
        <Text>Row</Text>
      </GlassHeader>
    </>
  );
};

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Screen />
    </SafeAreaProvider>,
  );

const layout = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });
const headerHeight = () => StyleSheet.flatten(screen.getByTestId('header').props.style).height;

it('starts from the estimated rows below the status bar', () => {
  renderScreen();

  // The status bar, 2 pt above the rows, the rows and 4 pt to the content; the material reaches 18 pt below the rows.
  expect(screen.getByTestId('content-top')).toHaveTextContent('97');
  expect(headerHeight()).toBe(111);
});

it('follows its rows as they grow, so the content and material move with them', () => {
  renderScreen();

  fireEvent(screen.getByTestId('header-rows'), 'layout', layout(193));

  expect(screen.getByTestId('content-top')).toHaveTextContent('197');
  expect(headerHeight()).toBe(211);
});
