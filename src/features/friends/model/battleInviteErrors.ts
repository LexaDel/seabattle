import type { MessageKey } from '@/shared/i18n';
import type { ErrorCode } from '@seabattle/game-protocol';

import { ApiError } from '@/shared/api';
import { ERROR_CODES, extractErrorCode } from '@seabattle/game-protocol';

const CODE_KEYS: Partial<Record<ErrorCode, MessageKey>> = {
  [ERROR_CODES.NETWORK_ERROR]: 'friends.error.network',
  [ERROR_CODES.UNAUTHORIZED]: 'friends.error.unauthorized',
  [ERROR_CODES.EMAIL_NOT_VERIFIED]: 'friends.error.verificationRequired',
  [ERROR_CODES.VALIDATION_ERROR]: 'friends.error.validation',
  [ERROR_CODES.RATE_LIMITED]: 'friends.error.rateLimited',
  [ERROR_CODES.NOT_FRIENDS]: 'friends.error.notFriends',
  [ERROR_CODES.FRIEND_OFFLINE]: 'friends.error.friendOffline',
  [ERROR_CODES.FRIEND_SELF_REQUEST]: 'friends.error.selfRequest',
  [ERROR_CODES.INVITE_EXPIRED]: 'friends.invite.error.expired',
  [ERROR_CODES.GONE]: 'friends.invite.error.expired',
  [ERROR_CODES.INVITE_NOT_PENDING]: 'friends.invite.error.notPending',
  [ERROR_CODES.INVITE_ROOM_UNAVAILABLE]: 'friends.invite.error.roomUnavailable',
  [ERROR_CODES.NOT_FOUND]: 'friends.invite.error.notFound',
  [ERROR_CODES.FORBIDDEN]: 'friends.invite.error.forbidden',
};

export type BattleInviteErrorContext = 'send' | 'accept' | 'decline';

export function getBattleInviteErrorMessage(error: unknown, context: BattleInviteErrorContext = 'send'): MessageKey {
  const code = extractErrorCode(error);

  if (error instanceof ApiError && error.status === 0) {
    return 'friends.error.network';
  }

  if (context === 'accept' && code === ERROR_CODES.NOT_FRIENDS) {
    return 'friends.invite.error.notFriendsAccept';
  }

  if (code === ERROR_CODES.CONFLICT) {
    if (error instanceof Error && error.message === 'Room is full') {
      return 'friends.invite.error.roomFull';
    }
    return context === 'accept' ? 'friends.invite.error.acceptActiveGame' : 'friends.invite.error.activeGame';
  }

  if (code !== null && CODE_KEYS[code] !== undefined) {
    return CODE_KEYS[code] as MessageKey;
  }

  return 'friends.error.generic';
}
