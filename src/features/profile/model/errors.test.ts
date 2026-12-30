import { ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { getExtendedStatsErrorMessage } from './errors';

describe('getExtendedStatsErrorMessage', () => {
  it('maps network errors by status 0 or network code', () => {
    expect(getExtendedStatsErrorMessage(new ApiError('Down', 0))).toBe('profile.extended.error.network');
    expect(getExtendedStatsErrorMessage(new ApiError('Down', 503, ERROR_CODES.NETWORK_ERROR))).toBe(
      'profile.extended.error.network',
    );
  });

  it('maps known error codes to dedicated message keys', () => {
    const cases = [
      [ERROR_CODES.UNAUTHORIZED, 'profile.extended.error.unauthorized'],
      [ERROR_CODES.EMAIL_NOT_VERIFIED, 'profile.extended.error.verificationRequired'],
      [ERROR_CODES.VALIDATION_ERROR, 'profile.extended.error.validation'],
      [ERROR_CODES.UNSUPPORTED_PERIOD, 'profile.extended.error.unsupportedPeriod'],
      [ERROR_CODES.RATE_LIMITED, 'profile.extended.error.rateLimited'],
      [ERROR_CODES.FORBIDDEN, 'profile.extended.error.forbidden'],
    ] as const;

    for (const [code, key] of cases) {
      expect(getExtendedStatsErrorMessage(new ApiError('Error', 400, code))).toBe(key);
    }
  });

  it('falls back to generic key for unknown codes, HTTP errors and non-ApiError values', () => {
    expect(getExtendedStatsErrorMessage(new ApiError('Server', 500, 'INTERNAL_ERROR'))).toBe(
      'profile.extended.error.generic',
    );
    expect(getExtendedStatsErrorMessage(new Error('boom'))).toBe('profile.extended.error.generic');
    expect(getExtendedStatsErrorMessage('string error')).toBe('profile.extended.error.generic');
    expect(getExtendedStatsErrorMessage(null)).toBe('profile.extended.error.generic');
  });
});
