import { screen } from '@testing-library/react-native';

import { renderedContrast, renderWithTheme } from '@components/ThemeProvider/themeTestUtils';
import { colorThemes } from '@shared/theme';
import { AA_NORMAL } from '@shared/utils/contrast';
import InviteFeedback from './InviteFeedback';

it.each(['light', 'dark'] as const)(
  'draws Retry and Share code readable on the card in the %s theme',
  async (scheme) => {
    const { setTheme } = await renderWithTheme(
      <InviteFeedback
        email="anna@example.com"
        status="failed"
        resend={{ isAvailable: true, waitSeconds: 0, isResending: false }}
        onRetry={jest.fn()}
        onShareCode={jest.fn()}
      />,
    );
    await setTheme(scheme);
    const { bg } = colorThemes[scheme].colors;

    expect(renderedContrast(screen.getByText('Retry'), bg)).toBeGreaterThanOrEqual(AA_NORMAL);
    expect(renderedContrast(screen.getByText('Share code'), bg)).toBeGreaterThanOrEqual(AA_NORMAL);
  },
);
