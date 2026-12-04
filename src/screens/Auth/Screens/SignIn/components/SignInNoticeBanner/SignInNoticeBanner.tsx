import { Banner } from '@components';
import type { SignInNotice } from '@shared/types';

// Why the app signed out on its own. A password is never filled in, and a lost answer claims nothing.
const SignInNoticeBanner = ({ notice }: { notice: SignInNotice }) => {
  switch (notice.kind) {
    case 'recovery':
      return null;
    case 'passwordChanged':
      return <Banner variant="card" tone="success" title="Password updated." text="Sign in with your new password." />;
    case 'passwordUnconfirmed':
      return (
        <Banner
          variant="card"
          tone="warn"
          title="We couldn’t confirm the password change"
          text="Try signing in with your new password. If it doesn’t work, try your previous password or reset it."
        />
      );
    case 'deletionCancelled':
      return (
        <Banner
          variant="card"
          tone="success"
          title="Deletion cancelled"
          text="Your account is active again. Sign in to continue."
        />
      );
    case 'sessionEnded':
      return (
        <Banner
          variant="card"
          tone="neutral"
          icon="lock"
          title="Please sign in again"
          text="Your session has ended. Sign in to continue."
        />
      );
  }
};

export default SignInNoticeBanner;
