import type {
  AccountDeletionMode,
  AccountDeletionStatus,
  CancelDeletionResponse,
  DeletionSessionPayload,
  DeletionSessionResponse,
} from '@api/dto';
import { baseApi } from '@redux/api/baseApi';

// Every answer here is explained on the deletion screens, a 429 included.
const isHandledRateLimit = () => true;

// The status of one deletion session, cached under its key: another session's answer never stands for it.
export interface DeletionStatusArg {
  key: number;
}

// Run the mutations with `track: false`: no password or token stays in the cache. Only the deletion session (never
// the access token) authorizes status, request and cancel; creating one sends no credential at all.
export const accountDeletionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    createDeletionSession: build.mutation<DeletionSessionResponse, DeletionSessionPayload>({
      query: (body) => ({
        url: '/users/account-deletion/session',
        method: 'POST',
        body,
        credential: 'none',
        isHandledRateLimit,
      }),
    }),
    getDeletionStatus: build.query<AccountDeletionStatus, DeletionStatusArg>({
      query: () => ({ url: '/users/account-deletion/status', credential: 'deletion', isHandledRateLimit }),
    }),
    requestDeletion: build.mutation<AccountDeletionStatus, DeletionStatusArg & { mode: AccountDeletionMode }>({
      query: ({ mode }) => ({
        url: '/users/account-deletion/request',
        method: 'POST',
        body: { mode },
        credential: 'deletion',
        isHandledRateLimit,
      }),
    }),
    cancelDeletion: build.mutation<CancelDeletionResponse, DeletionStatusArg>({
      query: () => ({
        url: '/users/account-deletion/cancel',
        method: 'POST',
        credential: 'deletion',
        isHandledRateLimit,
      }),
    }),
  }),
});
