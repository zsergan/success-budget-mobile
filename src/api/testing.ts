import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';

import type * as Instance from './instance';
import { bindHttpSession } from './session';

export interface TransportRequest {
  url: string;
  method: string;
  params?: Record<string, string | undefined>;
  data?: unknown;
  headers: InternalAxiosRequestConfig['headers'];
}

type Respond = (request: TransportRequest) => Promise<Partial<AxiosResponse>>;

interface RejectedResponse {
  response?: { status: number; data?: unknown; headers?: Record<string, string> };
}

const parseBody = (data: unknown) => (typeof data === 'string' && data !== '' ? JSON.parse(data) : data);

// The module for `jest.mock('@api/instance', ...)` that keeps the app's own client, its interceptors (auth, 401, the
// 429 toast) included, and replaces only the transport. `respond` answers `{ data }` or rejects `{ response }`.
// The test binds the HTTP session to its store (bindTestSession), or every request is cancelled as stale.
export const withTransport = (respond: Respond): typeof Instance => {
  const actual = jest.requireActual<typeof Instance>('./instance');

  return {
    ...actual,
    createHttpClient: () => {
      const client = actual.createHttpClient();

      client.defaults.adapter = async (config) => {
        const request = {
          url: config.url ?? '',
          method: (config.method ?? 'get').toUpperCase(),
          params: config.params,
          data: parseBody(config.data),
          headers: config.headers,
        };

        try {
          const { data } = await respond(request);

          return { data, status: 200, statusText: 'OK', headers: {}, config };
        } catch (error: unknown) {
          const { response } = (error ?? {}) as RejectedResponse;
          if (!response) throw error;

          throw new AxiosError(`Request failed with status code ${response.status}`, 'ERR_BAD_RESPONSE', config, null, {
            statusText: '',
            headers: {},
            config,
            ...response,
          } as AxiosResponse);
        }
      };

      return client;
    },
  };
};

// The app's binding for a test's own store, past its launch: a 429 is the generic toast's unless explained.
export const bindTestSession = (store: { getState: () => { auth: { sessionKey: number } } }) =>
  bindHttpSession({ getKey: () => store.getState().auth.sessionKey, end: () => {}, isLaunching: () => false });
