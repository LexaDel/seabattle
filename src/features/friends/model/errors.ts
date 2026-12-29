import type { MessageKey } from '@/shared/i18n';

import { ApiError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';

const CODE_KEYS: Partial<Record<ApiError['code'], MessageKey>> = {
  [ERROR_CODES.NETWORK_ERROR]: 'friends.error.network',
  [ERROR_CODES.UNAUTHORIZED]: 'friends.error.unauthorized',
  [ERROR_CODES.EMAIL_NOT_VERIFIED]: 'friends.error.verificationRequired',
  [ERROR_CODES.VALIDATION_ERROR]: 'friends.error.validation',
  [ERROR_CODES.USER_NOT_FOUND]: 'friends.error.userNotFound',
  [ERROR_CODES.FRIEND_SELF_REQUEST]: 'friends.error.selfRequest',
  [ERROR_CODES.ALREADY_FRIENDS]: 'friends.error.alreadyFriends',
  [ERROR_CODES.FRIEND_REQUEST_PROCESSED]: 'friends.error.requestProcessed',
  [ERROR_CODES.NOT_FOUND]: 'friends.error.notFound',
  [ERROR_CODES.RATE_LIMITED]: 'friends.error.rateLimited',
  [ERROR_CODES.NOT_FRIENDS]: 'friends.error.notFriends',
  [ERROR_CODES.FRIEND_OFFLINE]: 'friends.error.friendOffline',
  [ERROR_CODES.CONFLICT]: 'friends.error.conflict',
};

export function getFriendsErrorMessage(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === ERROR_CODES.NETWORK_ERROR) {
      return 'friends.error.network';
    }

    return CODE_KEYS[error.code] ?? 'friends.error.generic';
  }

  return 'friends.error.generic';
}
