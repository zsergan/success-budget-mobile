import type { AxiosError, AxiosRequestConfig } from 'axios';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

import { beginToast } from '@components/Toast/globalToast';
import type { ToastTicket } from '@components/Toast/message';
import { BASE_API_URL, AUTH_TOKEN_KEY } from '@shared/constants';
import { RATE_LIMITED_MESSAGE } from '@shared/utils/error';

import type { ErrorResponse } from './dto';
import { getRejectValue } from './errors';
import { endHttpSession, getDeletionKey, getDeletionToken, getHttpSessionKey, isHttpSessionLaunching } from './session';

declare module 'axios' {
  interface AxiosRequestConfig {
    sessionKey?: number;
    // `access` (the default) sends the stored access token; `none` sends no credential; `deletion` sends only the
    // deletion session, bound to the key it was sent with. The two credentials never travel together.
    credential?: 'access' | 'none' | 'deletion';
    deletionKey?: number;
    // A caller that handles this 429 itself keeps the generic toast quiet.
    isHandledRateLimit?: (error: ErrorResponse) => boolean;
    toastTicket?: ToastTicket;
  }
}

export const DELETION_TOKEN_HEADER = 'X-Account-Deletion-Token';

// A request with no answer by then fails like a lost connection; a write it carried may still have applied.
export const REQUEST_TIMEOUT_MS = 20_000;

// Sign-in/up (auth.api.ts) and the RTK Query base query share this auth, 401 and 429 handling.
export const createHttpClient = () => {
  const api = axios.create({ baseURL: BASE_API_URL, timeout: REQUEST_TIMEOUT_MS });

  api.interceptors.request.use(
    async (config) => {
      config.toastTicket ??= beginToast();

      if (config.credential === 'deletion') {
        config.deletionKey ??= getDeletionKey();
        const deletionToken = getDeletionToken();

        if (config.deletionKey !== getDeletionKey() || !deletionToken) {
          throw new axios.CanceledError('The deletion session has ended.', config);
        }

        delete config.headers.Authorization;
        config.headers[DELETION_TOKEN_HEADER] = deletionToken;

        return config;
      }

      // Captured before the token read, so a logout during it marks the request stale.
      config.sessionKey ??= getHttpSessionKey();

      if (config.sessionKey !== getHttpSessionKey()) {
        throw new axios.CanceledError('The request’s session has ended.', config);
      }

      const token = config.credential === 'none' ? null : await SecureStore.getItemAsync(AUTH_TOKEN_KEY);

      if (config.sessionKey !== getHttpSessionKey()) {
        throw new axios.CanceledError('The request’s session has ended.', config);
      }

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    },
    (error) => Promise.reject(error),
  );

  api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      const status = error.response?.status;
      const isSessionCurrent =
        error.config?.credential === 'deletion'
          ? error.config.deletionKey === getDeletionKey()
          : error.config?.sessionKey === getHttpSessionKey();

      if (status === 401 && isSessionCurrent && error.config?.headers?.Authorization) {
        endHttpSession();
      }

      if (
        status === 429 &&
        isSessionCurrent &&
        !isHttpSessionLaunching() &&
        !error.config?.isHandledRateLimit?.(getRejectValue(error))
      ) {
        error.config?.toastTicket?.show({ tone: 'error', text: RATE_LIMITED_MESSAGE, subject: 'rate-limit' });
      }

      return Promise.reject(error);
    },
  );

  return api;
};

export const ApiClient = () => {
  const api = createHttpClient();

  const get = <T>(url: string, config?: AxiosRequestConfig) => api.get<T>(url, config);

  const post = <T, U = unknown>(url: string, data: U, config?: AxiosRequestConfig) => api.post<T>(url, data, config);

  const put = <T, U = unknown>(url: string, data?: U) => api.put<T>(url, data);

  const deleteRequest = <T>(url: string) => api.delete<T>(url);

  return {
    get,
    post,
    put,
    deleteRequest,
  };
};
