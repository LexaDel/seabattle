import type { MessageKey } from '@/shared/i18n';

import { ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';

const CODE_KEYS: Partial<Record<ApiError['code'], MessageKey>> = {
  [ERROR_CODES.NETWORK_ERROR]: 'profile.extended.error.network',
  [ERROR_CODES.UNAUTHORIZED]: 'profile.extended.error.unauthorized',
  [ERROR_CODES.EMAIL_NOT_VERIFIED]: 'profile.extended.error.verificationRequired',
  [ERROR_CODES.VALIDATION_ERROR]: 'profile.extended.error.validation',
  [ERROR_CODES.UNSUPPORTED_PERIOD]: 'profile.extended.error.unsupportedPeriod',
  [ERROR_CODES.RATE_LIMITED]: 'profile.extended.error.rateLimited',
  [ERROR_CODES.FORBIDDEN]: 'profile.extended.error.forbidden',
};

export function getExtendedStatsErrorMessage(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === ERROR_CODES.NETWORK_ERROR) {
      return 'profile.extended.error.network';
    }

    return CODE_KEYS[error.code] ?? 'profile.extended.error.generic';
  }

  return 'profile.extended.error.generic';
}
