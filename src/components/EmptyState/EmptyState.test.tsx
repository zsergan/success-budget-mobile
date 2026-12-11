import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { colorThemes } from '@shared/theme';

import EmptyState from './EmptyState';

const { colors } = colorThemes.light;

const buttonStyle = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);

const base = { icon: 'calendar', title: 'Nothing in this period', description: 'No transactions.' } as const;

describe('EmptyState actions', () => {
  it('outlines a tertiary first action and keeps it full width', () => {
    const onPress = jest.fn();

    render(
      <EmptyState {...base} actionLabel="Jump to Aug 29, 2026" actionVariant="tertiary" onActionPress={onPress} />,
    );

    expect(buttonStyle('Jump to Aug 29, 2026')).toMatchObject({
      alignSelf: 'stretch',
      borderWidth: 1,
      borderColor: colors.hairline,
      backgroundColor: 'transparent',
    });

    fireEvent.press(screen.getByRole('button', { name: 'Jump to Aug 29, 2026' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the second action outlined and full width beside a filled first one', () => {
    render(
      <EmptyState
        {...base}
        actionLabel="Back to December"
        actionVariant="secondary"
        onActionPress={jest.fn()}
        secondaryActionLabel="Jump to Aug 29, 2026"
        onSecondaryActionPress={jest.fn()}
      />,
    );

    expect(buttonStyle('Back to December')).toMatchObject({ alignSelf: 'stretch', backgroundColor: colors.secondary });
    expect(buttonStyle('Back to December').borderWidth).toBeUndefined();
    expect(buttonStyle('Jump to Aug 29, 2026')).toMatchObject({
      alignSelf: 'stretch',
      borderWidth: 1,
      borderColor: colors.hairline,
    });
  });

  it('keeps a primary action filled and without an outline', () => {
    render(<EmptyState {...base} actionLabel="Add transaction" actionIcon="plus" onActionPress={jest.fn()} />);

    expect(buttonStyle('Add transaction')).toMatchObject({ alignSelf: 'stretch', backgroundColor: colors.accent });
    expect(buttonStyle('Add transaction').borderWidth).toBeUndefined();
  });
});
