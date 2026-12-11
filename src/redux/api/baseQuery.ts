import type { BaseQueryFn } from '@reduxjs/toolkit/query';
import type { AxiosRequestConfig, Method } from 'axios';

import type { ErrorResponse } from '@api/dto';
import { getRejectValue } from '@api/errors';
import { createHttpClient } from '@api/instance';
import type { RootState } from '@redux/Store';
import { API_V2_BASE_URL } from '@shared/constants';

import { isReadExplained } from './explainedReads';

export interface HttpRequest {
  url: string;
  method?: Method;
  body?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  // A 429 the caller explains itself keeps the generic toast quiet; a mutation's caller always does, and a read's
  // when a screen claims it (explainedReads.ts).
  isHandledRateLimit?: AxiosRequestConfig['isHandledRateLimit'];
  // Transactions and statistics are on `/api/v2`; everything else stays on the client's `/api/v1`.
  apiVersion?: 2;
  // `deletion`: the deletion session alone, and its answer belongs to that session, not to the signed-in one.
  // `none`: no credential at all, as when one is being created.
  credential?: 'none' | 'deletion';
}

const http = createHttpClient();

// Every write reports its own failure where it was asked: a form, a sheet, the transaction flow or a cooldown.
const isWriteRateLimitHandled = () => true;

const sessionEndedError = (url: string): ErrorResponse => ({
  message: 'The session this request belonged to has ended.',
  path: url,
  statusCode: 0,
  timestamp: new Date().toISOString(),
  isStale: true,
});

// A response that outlives the session it was sent in never reaches the cache
// or an onQueryStarted side effect as a success, even if logout could not abort it.
export const httpBaseQuery: BaseQueryFn<HttpRequest, unknown, ErrorResponse> = async (
  { url, method = 'GET', body, params, headers, isHandledRateLimit, apiVersion, credential },
  { signal, getState, type, queryCacheKey },
) => {
  const keyOf = (state: RootState) =>
    credential === 'deletion' ? state.accountDeletion.credentialKey : state.auth.sessionKey;
  const sent = getState() as RootState;
  const { sessionKey } = sent.auth;
  const requestKey = keyOf(sent);
  const isReadRateLimitHandled = () => isReadExplained(getState() as RootState, queryCacheKey);
  const handlesRateLimit =
    isHandledRateLimit ?? (type === 'mutation' ? isWriteRateLimitHandled : isReadRateLimitHandled);
  const isSessionCurrent = () => keyOf(getState() as RootState) === requestKey;

  try {
    const response = await http.request({
      url,
      method,
      data: body,
      params,
      headers,
      signal,
      sessionKey,
      ...(credential && { credential }),
      ...(credential === 'deletion' && { deletionKey: requestKey }),
      ...(apiVersion === 2 && { baseURL: API_V2_BASE_URL }),
      isHandledRateLimit: handlesRateLimit,
    });

    // RTK Query treats `data: undefined` as a malformed result; empty bodies (void handlers) become null.
    return isSessionCurrent() ? { data: response.data ?? null } : { error: sessionEndedError(url) };
  } catch (error: unknown) {
    return { error: isSessionCurrent() ? getRejectValue(error) : sessionEndedError(url) };
  }
};
