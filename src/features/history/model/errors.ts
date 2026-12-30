import type { MessageKey } from '@/shared/i18n';

import { ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';

const CODE_KEYS: Partial<Record<ApiError['code'], MessageKey>> = {
  [ERROR_CODES.NETWORK_ERROR]: 'history.error.network',
  [ERROR_CODES.UNAUTHORIZED]: 'history.error.unauthorized',
  [ERROR_CODES.EMAIL_NOT_VERIFIED]: 'history.error.verificationRequired',
  [ERROR_CODES.VALIDATION_ERROR]: 'history.error.validation',
  [ERROR_CODES.NOT_FOUND]: 'history.error.notFound',
  [ERROR_CODES.RATE_LIMITED]: 'history.error.rateLimited',
  [ERROR_CODES.FORBIDDEN]: 'history.error.forbidden',
};

export function getHistoryErrorMessage(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === ERROR_CODES.NETWORK_ERROR) {
      return 'history.error.network';
    }

    return CODE_KEYS[error.code] ?? 'history.error.generic';
  }

  return 'history.error.generic';
}
