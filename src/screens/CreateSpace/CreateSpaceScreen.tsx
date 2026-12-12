import { Text, View } from 'react-native';
import { Controller } from 'react-hook-form';

import { Banner, Button, Input, RootLayout, SegmentedControl, TextLink } from '@components';
import CurrencyField from '@components/Form/CurrencyField/CurrencyField';
import { useCurrencyOptions, useThemedStyles } from '@hooks';
import type { SegmentOption } from '@components';
import type { RootStackScreenProps } from '@shared/types';
import type { ScreenNames } from '@shared/enums';
import { SpaceType } from '@shared/enums';
import InviteChips from './InviteChips';
import useCreateSpaceForm from './useCreateSpaceForm';

import createStyles from './style';

const SPACE_TYPES: SegmentOption<SpaceType>[] = [
  { value: SpaceType.PERSONAL, label: 'Personal', icon: 'user' },
  { value: SpaceType.GROUP, label: 'Group', icon: 'users' },
];

interface Props extends RootStackScreenProps<ScreenNames.CREATE_SPACE_SCREEN> {}

const CreateSpaceScreen = ({ navigation }: Props) => {
  const styles = useThemedStyles(createStyles);
  const { control, watch, willInvite, onSubmit, isSubmitDisabled, submitError, pendingNotice } = useCreateSpaceForm({
    navigation,
  });
  const currencies = useCurrencyOptions();

  const selectedType = watch('type');
  const isGroup = selectedType === SpaceType.GROUP;

  return (
    <RootLayout style={styles.root} header={{ title: 'Create a space', onBack: () => navigation.goBack() }}>
      <View style={styles.sectionsContainer}>
        <View style={styles.section}>
          <Text style={styles.label}>Space type</Text>

          <Controller
            name="type"
            control={control}
            render={({ field: { onChange, value } }) => (
              <SegmentedControl
                options={SPACE_TYPES}
                value={value}
                onChange={onChange}
                accessibilityLabel="Space type"
              />
            )}
          />
        </View>

        <View style={styles.section}>
          <Controller
            name="name"
            control={control}
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Input
                variant="outlined"
                label="Space name"
                placeholder="Family budget"
                value={value}
                onChangeText={onChange}
                error={error?.message}
              />
            )}
          />
        </View>

        <View style={styles.section}>
          <Controller
            name="currency"
            control={control}
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <CurrencyField
                label="Currency"
                sheetTitle="Currency of the new space"
                currencies={currencies.currencies}
                value={value}
                defaultId={currencies.defaultId}
                onChange={onChange}
                isLoading={currencies.isLoading}
                disabled={currencies.hasError}
                hint="The owner can change it later in Profile; amounts are not converted."
                error={currencies.hasError ? 'Couldn’t load the currencies.' : error?.message}
              />
            )}
          />

          {currencies.hasError && (
            <View style={styles.retryCurrencies}>
              <TextLink
                title="Try again"
                onPress={currencies.retry}
                accessibilityRole="button"
                accessibilityLabel="Load the currencies again"
              />
            </View>
          )}
        </View>

        {isGroup ? (
          <View style={styles.section}>
            <Text style={styles.label}>Invite by email</Text>

            <Controller
              name="invites"
              control={control}
              render={({ field: { onChange, value } }) => <InviteChips emails={value} onChange={onChange} />}
            />

            <Text style={styles.hint}>
              People join after accepting. Until then they can&apos;t be assigned to transactions. Each transaction
              shows who added it and who it&apos;s assigned to.
            </Text>
          </View>
        ) : (
          <Text style={styles.hint}>
            Only you can see a personal space — there&apos;s nobody to invite. You can start adding transactions right
            away.
          </Text>
        )}

        {submitError && <Banner tone="danger" text={submitError} />}
        {pendingNotice && <Banner tone="warn" text={pendingNotice} />}
      </View>

      <Button
        title={willInvite ? 'Create and invite' : 'Create space'}
        onPress={onSubmit}
        disabled={isSubmitDisabled}
      />
    </RootLayout>
  );
};

export default CreateSpaceScreen;
