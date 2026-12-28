import { ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { getAuthErrorMessage } from './errors';

describe('getAuthErrorMessage', () => {
  it('maps known API error messages', () => {
    expect(getAuthErrorMessage(new ApiError('Invalid email or password', 401))).toBe('auth.error.invalidCredentials');
  });

  it('returns generic message for unknown server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Something went wrong', 500))).toBe('auth.error.serverUnavailable');
  });

  it('uses stable server error codes when the message is unknown', () => {
    expect(getAuthErrorMessage(new ApiError('Token expired', 401, ERROR_CODES.UNAUTHORIZED))).toBe(
      'auth.error.unauthorized',
    );
    expect(getAuthErrorMessage(new ApiError('Forbidden', 403, ERROR_CODES.EMAIL_NOT_VERIFIED))).toBe(
      'auth.error.verificationRequired',
    );
    expect(getAuthErrorMessage(new ApiError('Slow down', 429, ERROR_CODES.RATE_LIMITED))).toBe(
      'auth.error.tooManyRequests',
    );
  });

  it('recognizes network failures by code even with a different message', () => {
    expect(getAuthErrorMessage(new ApiError('Connection dropped', 0, ERROR_CODES.NETWORK_ERROR))).toBe(
      'auth.error.network',
    );
  });

  it('returns generic message for unknown error objects', () => {
    expect(getAuthErrorMessage(new Error('Network down'))).toBe('auth.error.generic');
  });

  it('returns fallback for unknown values', () => {
    expect(getAuthErrorMessage('unexpected')).toBe('auth.error.generic');
  });
});
