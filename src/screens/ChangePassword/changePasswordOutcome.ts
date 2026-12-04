import type { ErrorResponse } from '@api/dto';
import { ApiErrorCode } from '@api/dto';

// What the change's answer leaves to do. Only `wrongCurrent`, `invalid` and `throttled` are refusals; a lost answer
// may follow a change that committed, and `sessionEnded` comes from a session the server has already ended.
export type ChangeFailure =
  | { kind: 'wrongCurrent' }
  | { kind: 'invalid'; text: string }
  | { kind: 'throttled'; retryAt: number }
  | { kind: 'sessionEnded' }
  | { kind: 'lostAnswer' }
  | { kind: 'server' };

const DEFAULT_PAUSE_MS = 60_000;

export const changeFailureOf = (error: ErrorResponse, now = Date.now()): ChangeFailure => {
  if (error.code === ApiErrorCode.CURRENT_PASSWORD_INVALID) return { kind: 'wrongCurrent' };
  if (error.isStale || error.statusCode === 401) return { kind: 'sessionEnded' };
  if (error.statusCode === 429) return { kind: 'throttled', retryAt: now + (error.retryAfterMs ?? DEFAULT_PAUSE_MS) };
  if (error.statusCode === 0) return { kind: 'lostAnswer' };
  if (error.statusCode === 400) {
    const message = Array.isArray(error.message) ? error.message[0]?.error : error.message;
    return { kind: 'invalid', text: message || 'Check the new password and try again.' };
  }

  return { kind: 'server' };
};

export const formatWait = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
