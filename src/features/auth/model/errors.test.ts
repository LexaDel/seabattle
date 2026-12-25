import { ApiError } from '@/shared/api';
import { describe, expect, it } from 'vitest';

import { getAuthErrorMessage } from './errors';

describe('getAuthErrorMessage', () => {
  it('maps known API error messages', () => {
    expect(getAuthErrorMessage(new ApiError('Invalid email or password', 401))).toBe('auth.error.invalidCredentials');
  });

  it('returns generic message for unknown server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Something went wrong', 500))).toBe('auth.error.serverUnavailable');
  });

  it('returns generic message for unknown error objects', () => {
    expect(getAuthErrorMessage(new Error('Network down'))).toBe('auth.error.generic');
  });

  it('returns fallback for unknown values', () => {
    expect(getAuthErrorMessage('unexpected')).toBe('auth.error.generic');
  });
});
