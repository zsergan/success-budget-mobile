import { versionLineOf } from './appVersionLine';

const ours = { applicationId: 'com.zsergan.successbudget', version: '1.0.0', build: '42', isDevelopment: false };

it('shows the installed binary’s version and build', () => {
  expect(versionLineOf(ours)).toBe('Success Budget 1.0.0 · build 42');
});

it('never shows Expo Go’s own version as the app’s', () => {
  expect(versionLineOf({ ...ours, applicationId: 'host.exp.Exponent', isDevelopment: true })).toBe(
    'Success Budget · development build',
  );
});

it('says nothing it cannot read', () => {
  expect(versionLineOf({ applicationId: null, version: null, build: null, isDevelopment: false })).toBe(
    'Success Budget',
  );
  expect(versionLineOf({ ...ours, build: null, isDevelopment: true })).toBe('Success Budget · development build');
});
