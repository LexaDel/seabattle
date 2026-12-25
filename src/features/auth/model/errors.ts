import type { MessageKey } from '@/shared/i18n';

import { API_NETWORK_ERROR_MESSAGE, ApiError } from '@/shared/api';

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

export function getAuthErrorMessage(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    const key = ERROR_KEYS[error.message];
    if (key !== undefined) {
      return key;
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
