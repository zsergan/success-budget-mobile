import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { useFieldRevealScroll } from '@components/RootLayout/FieldReveal';

import FormLayout from './FormLayout';

jest.mock('@components/RootLayout/FieldReveal', () => {
  const actual = jest.requireActual('@components/RootLayout/FieldReveal');
  return { ...actual, useFieldRevealScroll: jest.fn(actual.useFieldRevealScroll) };
});

const revealedBelow = () => jest.mocked(useFieldRevealScroll).mock.lastCall?.[1];

const METRICS = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 59, left: 0, right: 0, bottom: 34 } };

const renderForm = (props: Partial<Parameters<typeof FormLayout>[0]>) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <FormLayout title="Change password" action={<Text>Save</Text>} {...props}>
        <Text>Fields</Text>
      </FormLayout>
    </SafeAreaProvider>,
  );

describe('on a screen pushed over a tab', () => {
  it('puts Back and the title in the pinned header, with the description first in the content', () => {
    const onBack = jest.fn();
    renderForm({ isPushed: true, onBackButtonPress: onBack, description: 'Enter your current password.' });

    expect(screen.getByTestId('pushed-header')).toHaveTextContent(/Change password/);
    expect(screen.getAllByRole('header')).toHaveLength(1);
    expect(screen.getByText('Enter your current password.')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('reveals focused fields below the header, as tall as it was measured', () => {
    renderForm({ isPushed: true });

    fireEvent(screen.getByTestId('pushed-header-rows'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 59 + 2 + 3 + 84 + 5 } },
    });

    expect(revealedBelow()).toBe(59 + 2 + 3 + 84 + 5);
  });

  it('keeps Back in place, disabled, while the screen cannot be left', () => {
    renderForm({ isPushed: true });

    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  });
});

describe('on a signed-out form', () => {
  it('keeps the large title under Back, with no pushed header', () => {
    renderForm({ title: 'Sign in', onBackButtonPress: jest.fn() });

    expect(screen.queryByTestId('pushed-header')).toBeNull();
    expect(screen.getByRole('header')).toHaveTextContent('Sign in');
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(revealedBelow()).toBe(0);
  });
});
