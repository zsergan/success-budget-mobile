import type { PasswordChangePayload, ProfileResponse, UpdateProfilePayload } from '@api/dto';
import { baseApi, invalidatesOnSuccess } from '@redux/api/baseApi';

// Both explain a 429 on their own screen.
const isHandledRateLimit = () => true;

export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProfile: build.query<ProfileResponse, void>({
      query: () => ({ url: '/users/profile' }),
      providesTags: ['Profile'],
    }),
    // Every space shows the name on its members and on the records the user wrote or is assigned, statistics
    // included, so all of them load again; the profile takes the answer at once.
    updateProfile: build.mutation<ProfileResponse, UpdateProfilePayload>({
      query: (body) => ({ url: '/users/profile', method: 'PATCH', body, isHandledRateLimit }),
      invalidatesTags: invalidatesOnSuccess(() => ['Members', 'Transactions']),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(profileApi.util.upsertQueryData('getProfile', undefined, data));
        } catch {
          // A refused or stale update leaves the profile as it was.
        }
      },
    }),
    // Trigger with `track: false`: no password stays in the cache. A success ends every session, this one included.
    changePassword: build.mutation<void, PasswordChangePayload>({
      query: (body) => ({ url: '/users/password-change', method: 'POST', body, isHandledRateLimit }),
    }),
  }),
});

export const { useGetProfileQuery, useUpdateProfileMutation } = profileApi;
