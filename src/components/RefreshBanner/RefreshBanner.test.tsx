import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Icon from '@components/Icon/Icon';
import { colorThemes } from '@shared/theme';
import RefreshBanner, { REFRESH_FAILED_TEXT } from './RefreshBanner';

const { colors } = colorThemes.light;

it('says the refresh failed on the neutral surface, with the refresh sign and a text Retry', () => {
  const onRetry = jest.fn();
  render(<RefreshBanner onRetry={onRetry} />);

  expect(screen.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
  expect(StyleSheet.flatten(screen.UNSAFE_getByProps({ accessibilityRole: 'alert' }).props.style)).toMatchObject({
    backgroundColor: colors.track,
  });
  expect(screen.UNSAFE_getAllByType(Icon).map((icon) => icon.props.name)).toEqual(['refresh']);

  fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('keeps Retry named but busy while it retries', () => {
  render(<RefreshBanner isRetrying onRetry={jest.fn()} />);

  expect(screen.getByRole('button', { name: 'Retry' }).props.accessibilityState).toMatchObject({
    busy: true,
    disabled: true,
  });
});
