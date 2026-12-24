import { ApiError } from '@/shared/api';
import { describe, expect, it } from 'vitest';

import { getAuthErrorMessage } from './errors';

const t = (id: string) => id;

describe('getAuthErrorMessage', () => {
  it('maps known API error messages', () => {
    expect(getAuthErrorMessage(new ApiError('Invalid email or password', 401), t)).toBe(
      'auth.error.invalidCredentials',
    );
  });

  it('returns generic message for unknown server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Something went wrong', 500), t)).toBe('auth.error.serverUnavailable');
  });

  it('returns generic message for unknown error objects', () => {
    expect(getAuthErrorMessage(new Error('Network down'), t)).toBe('auth.error.generic');
  });

  it('returns fallback for unknown values', () => {
    expect(getAuthErrorMessage('unexpected', t)).toBe('auth.error.generic');
  });
});
