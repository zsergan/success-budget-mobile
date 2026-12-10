import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';

import FrameScrollView from '@components/ScreenFrame/FrameScrollView';
import ScreenFrame from '@components/ScreenFrame/ScreenFrame';
import useLayout from '@hooks/useLayout';
import { getLayout, scaleFont } from '@shared/layout';

import type { PushedHeaderProps } from './PushedHeader';

jest.mock('@hooks/useLayout', () => {
  const { getLayout: layoutOf } = jest.requireActual('@shared/layout');
  return { __esModule: true, default: jest.fn(() => layoutOf({ width: 393, height: 852, fontScale: 1 })) };
});

const mockedLayout = jest.mocked(useLayout);

const METRICS = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 59, left: 0, right: 0, bottom: 34 } };

const renderHeader = (header: PushedHeaderProps) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ScreenFrame edges={['top', 'left', 'right']} header={header}>
        <FrameScrollView testID="content" contentContainerStyle={{ paddingTop: 10 }}>
          <Text>Content</Text>
        </FrameScrollView>
      </ScreenFrame>
    </SafeAreaProvider>,
  );

const title = () => screen.getByRole('header');
const back = (name = 'Back') => screen.getByRole('button', { name });

afterEach(() => {
  mockedLayout.mockImplementation(() => getLayout({ width: 393, height: 852, fontScale: 1 }));
});

it('goes back from its Back button, a 34-pt tile with a 44 × 44 target', () => {
  const onBack = jest.fn();
  renderHeader({ title: 'Account settings', onBack });

  fireEvent.press(back());

  expect(onBack).toHaveBeenCalledTimes(1);
  expect(back().props.hitSlop).toEqual({ top: 5, bottom: 5, left: 5, right: 5 });
});

it('names Back as the screen asks', () => {
  renderHeader({ title: 'Edit transaction', onBack: jest.fn(), backLabel: 'Back to details' });

  expect(back('Back to details')).toBeTruthy();
});

it('keeps Back in place but disabled while the screen cannot be left', () => {
  renderHeader({ title: 'Change password' });

  expect(back()).toBeDisabled();
});

it('shows the title as the screen’s heading on one line, in title-sm', () => {
  renderHeader({ title: 'Expense categories', onBack: jest.fn() });

  expect(title()).toHaveTextContent('Expense categories');
  expect(title().props.numberOfLines).toBe(1);
  expect(StyleSheet.flatten(title().props.style)).toMatchObject({ fontSize: 20, lineHeight: 26, letterSpacing: -0.2 });
});

it('lets the title wrap to two lines and grow up to 160 % with larger text, while Back keeps its size', () => {
  const ax3 = getLayout({ width: 375, height: 667, fontScale: 2.35 });
  mockedLayout.mockImplementation(() => ax3);
  renderHeader({ title: 'Expense categories', onBack: jest.fn() });

  const { fontSize, lineHeight } = StyleSheet.flatten(title().props.style);
  expect(title().props.numberOfLines).toBe(2);
  // The system multiplies the style by the font scale: what is drawn stops at 1.6 × the design size.
  expect((fontSize as number) * 2.35).toBeCloseTo(scaleFont(20, ax3) * 1.6);
  expect((lineHeight as number) * 2.35).toBeCloseTo(scaleFont(26, ax3) * 1.6);
  expect(back().props.hitSlop).toEqual({ top: 5, bottom: 5, left: 5, right: 5 });
});

it('shows one trailing item after the title', () => {
  renderHeader({ title: 'Expense categories', onBack: jest.fn(), trailing: <Text>12</Text> });

  expect(screen.getByText('12')).toBeTruthy();
});

it('is pinned over the status bar and starts the content below its row', () => {
  renderHeader({ title: 'Members', onBack: jest.fn() });

  expect(StyleSheet.flatten(screen.getByTestId('pushed-header').props.style)).toMatchObject({
    position: 'absolute',
    top: 0,
  });
  // The status bar, 5 pt, the 44-pt row and 5 pt; then the screen's own padding.
  expect(StyleSheet.flatten(screen.getByTestId('content').props.contentContainerStyle).paddingTop).toBe(
    59 + 5 + 44 + 5 + 10,
  );

  fireEvent(screen.getByTestId('pushed-header-rows'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 59 + 2 + 3 + 84 + 5 } },
  });

  expect(StyleSheet.flatten(screen.getByTestId('content').props.contentContainerStyle).paddingTop).toBe(
    59 + 2 + 3 + 84 + 5 + 10,
  );
});

it('draws the tab headers’ material (GlassSurface, opaque under Reduce Transparency) behind its row', () => {
  renderHeader({ title: 'Members', onBack: jest.fn() });

  expect(screen.getByTestId('pushed-header-glass')).toBeTruthy();
});
