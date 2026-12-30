import type { MessageKey } from '@/shared/i18n';

import { ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';

const CODE_KEYS: Partial<Record<ApiError['code'], MessageKey>> = {
  [ERROR_CODES.NETWORK_ERROR]: 'rating.error.network',
  [ERROR_CODES.UNAUTHORIZED]: 'rating.error.unauthorized',
  [ERROR_CODES.EMAIL_NOT_VERIFIED]: 'rating.error.verificationRequired',
  [ERROR_CODES.VALIDATION_ERROR]: 'rating.error.validation',
  [ERROR_CODES.UNSUPPORTED_PERIOD]: 'rating.error.unsupportedPeriod',
  [ERROR_CODES.RATE_LIMITED]: 'rating.error.rateLimited',
  [ERROR_CODES.FORBIDDEN]: 'rating.error.forbidden',
};

export function getRatingErrorMessage(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === ERROR_CODES.NETWORK_ERROR) {
      return 'rating.error.network';
    }

    return CODE_KEYS[error.code] ?? 'rating.error.generic';
  }

  return 'rating.error.generic';
}
