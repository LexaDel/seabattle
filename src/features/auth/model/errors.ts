import type { MessageKey } from '@/shared/i18n';

import { API_NETWORK_ERROR_MESSAGE, ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';

const ERROR_KEYS: Record<string, MessageKey> = {
  [API_NETWORK_ERROR_MESSAGE]: 'auth.error.network',
  'Could not connect to the server': 'auth.error.network',
  'Email is already verified': 'auth.error.emailAlreadyVerified',
  'Invalid email or password': 'auth.error.invalidCredentials',
  'Invalid or expired password reset token': 'auth.error.invalidResetToken',
  'Invalid or expired refresh token': 'auth.error.invalidRefreshToken',
  'Invalid or expired verification token': 'auth.error.invalidVerificationToken',
  'Please wait before requesting another verification email': 'auth.error.verificationCooldown',
  'Too many requests': 'auth.error.tooManyRequests',
  'Too many verification emails requested, try again later': 'auth.error.tooManyVerificationEmails',
  Unauthorized: 'auth.error.unauthorized',
  'User not found': 'auth.error.userNotFound',
  'Email verification is required for online play and statistics': 'auth.error.verificationRequired',
};

const CODE_KEYS: Partial<Record<ApiError['code'], MessageKey>> = {
  [ERROR_CODES.EMAIL_NOT_VERIFIED]: 'auth.error.verificationRequired',
  [ERROR_CODES.UNAUTHORIZED]: 'auth.error.unauthorized',
  [ERROR_CODES.RATE_LIMITED]: 'auth.error.tooManyRequests',
};

export function getAuthErrorMessage(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.code === ERROR_CODES.NETWORK_ERROR) {
      return 'auth.error.network';
    }

    const key = ERROR_KEYS[error.message];
    if (key !== undefined) {
      return key;
    }

    const codeKey = CODE_KEYS[error.code];
    if (codeKey !== undefined) {
      return codeKey;
    }

    if (error.status === 0) {
      return 'auth.error.network';
    }

    if (error.status >= 500) {
      return 'auth.error.serverUnavailable';
    }

    return 'auth.error.generic';
  }

  return 'auth.error.generic';
}
