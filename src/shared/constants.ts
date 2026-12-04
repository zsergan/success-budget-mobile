import theme from '@shared/theme';
import { resolveApiBaseUrl, withApiVersion } from '@shared/utils/apiBaseUrl';
import { originOf } from '@shared/utils/inviteLink';

const API_BASE_URLS = {
  local: 'http://localhost:3000/api/v1',
  dev: 'https://success-budget-backend-staging-x3dqf.ondigitalocean.app/api/v1',
  prod: null,
};

// Expo inlines EXPO_PUBLIC_* only when read as `process.env.NAME`, so pass them in rather than read them in the helper.
export const BASE_API_URL = resolveApiBaseUrl({
  urls: API_BASE_URLS,
  env: process.env.EXPO_PUBLIC_API_ENV,
  overrideUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
  isDevBuild: __DEV__,
});
// Transactions and statistics: space-owned records with an author and an assignment, no wallets.
export const API_V2_BASE_URL = withApiVersion(BASE_API_URL, 2);
// The backend serves invitation links from the root of its API host (PUBLIC_WEB_ORIGIN).
export const INVITE_LINK_ORIGIN = originOf(BASE_API_URL);
export const AUTH_TOKEN_KEY = 'sbm-AUTH_TOKEN_KEY';
export const PENDING_INVITATION_KEY = 'sbm-PENDING_INVITATION';
// A deletion session, kept only while deletion is managed or a destructive request awaits its answer.
export const DELETION_SESSION_KEY = 'sbm-ACCOUNT_DELETION_SESSION';
export const DELETED_ACCOUNT_CLEANUP_KEY = 'sbm-DELETED_ACCOUNT_CLEANUP';
export const BALANCE_HIDDEN_KEY = 'sbm-BALANCE_HIDDEN';
export const THEME_PREFERENCE_KEY = 'sbm-THEME_PREFERENCE';

// Mirrors the backend's temporary SPACE_LIMITS (success-budget-backend/src/shared/constants.ts) — not a considered business rule; change both together.
export const SPACE_LIMITS = {
  MAX_MEMBERS_PER_SPACE: 20,
  MAX_PENDING_INVITES_PER_SPACE: 10,
};

export const INVITE_EXPIRY_DAYS = 7;

// Fallback only: prefer the 429's `error.retryAfterMs` (see @api/errors).
export const INVITE_RATE_LIMIT_COOLDOWN_MS = 60_000;

// The server keeps an Idempotency-Key's answer for 24 hours; past this a write is never resent on its own.
export const IDEMPOTENCY_KEY_LIFETIME_MS = 23 * 60 * 60 * 1000;

// The floating + sits this far above the tab panel (Home Page and Wallets.dc.html).
export const FAB_GAP = theme.spacing.md;
export const FAB_SIZE = 58;
// Past the tab panel, the padding a scrollable screen with a + needs so its last row clears the button with a gap.
export const FAB_SCROLL_CLEARANCE = FAB_GAP + FAB_SIZE + theme.spacing.lg;
