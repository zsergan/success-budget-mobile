import { AccessibilityInfo } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';

import GlassSurface from './GlassSurface';

type Listener = (isEnabled: boolean) => void;

let changeListener: Listener | undefined;

const mockSystem = (isEnabled: boolean) => {
  jest.spyOn(AccessibilityInfo, 'isReduceTransparencyEnabled').mockResolvedValue(isEnabled);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((_event: string, listener: Listener) => {
    changeListener = listener;
    return { remove: jest.fn() };
  }) as never);
};

const renderSurface = async () => {
  render(<GlassSurface testID="glass" tint="rgba(255,255,255,0.74)" opaqueColor="#FFFFFF" />);
  await act(async () => {});
};

const isBlurred = () => screen.queryByTestId('glass-blur') !== null;

afterEach(() => {
  jest.restoreAllMocks();
  changeListener = undefined;
});

it('blurs what is behind it', async () => {
  mockSystem(false);
  await renderSurface();

  expect(isBlurred()).toBe(true);
});

it('is opaque under Reduce Transparency', async () => {
  mockSystem(true);
  await renderSurface();

  expect(isBlurred()).toBe(false);
});

it('follows Reduce Transparency switched while the app runs', async () => {
  mockSystem(false);
  await renderSurface();

  act(() => changeListener?.(true));
  expect(isBlurred()).toBe(false);

  act(() => changeListener?.(false));
  expect(isBlurred()).toBe(true);
});
