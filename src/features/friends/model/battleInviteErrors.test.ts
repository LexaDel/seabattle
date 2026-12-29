import { ApiError, SocketRequestError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { getBattleInviteErrorMessage } from './battleInviteErrors';

describe('getBattleInviteErrorMessage', () => {
  it('maps all invite socket and API error codes to localized message keys', () => {
    const cases: Array<[string, string]> = [
      [ERROR_CODES.NETWORK_ERROR, 'friends.error.network'],
      [ERROR_CODES.UNAUTHORIZED, 'friends.error.unauthorized'],
      [ERROR_CODES.EMAIL_NOT_VERIFIED, 'friends.error.verificationRequired'],
      [ERROR_CODES.VALIDATION_ERROR, 'friends.error.validation'],
      [ERROR_CODES.RATE_LIMITED, 'friends.error.rateLimited'],
      [ERROR_CODES.NOT_FRIENDS, 'friends.error.notFriends'],
      [ERROR_CODES.FRIEND_OFFLINE, 'friends.error.friendOffline'],
      [ERROR_CODES.FRIEND_SELF_REQUEST, 'friends.error.selfRequest'],
      [ERROR_CODES.INVITE_EXPIRED, 'friends.invite.error.expired'],
      [ERROR_CODES.GONE, 'friends.invite.error.expired'],
      [ERROR_CODES.INVITE_NOT_PENDING, 'friends.invite.error.notPending'],
      [ERROR_CODES.INVITE_ROOM_UNAVAILABLE, 'friends.invite.error.roomUnavailable'],
      [ERROR_CODES.NOT_FOUND, 'friends.invite.error.notFound'],
      [ERROR_CODES.FORBIDDEN, 'friends.invite.error.forbidden'],
    ];

    for (const [code, expected] of cases) {
      expect(getBattleInviteErrorMessage(new SocketRequestError('server msg', code as never))).toBe(expected);
    }
  });

  it('distinguishes CONFLICT messages, handles ApiError status 0 and falls back safely', () => {
    expect(getBattleInviteErrorMessage(new ApiError('Room is full', 409, ERROR_CODES.CONFLICT))).toBe(
      'friends.invite.error.roomFull',
    );
    expect(
      getBattleInviteErrorMessage(new ApiError('Player already has an active game', 409, ERROR_CODES.CONFLICT)),
    ).toBe('friends.invite.error.activeGame');
    expect(getBattleInviteErrorMessage(new ApiError('Network', 0, ERROR_CODES.INTERNAL_ERROR))).toBe(
      'friends.error.network',
    );
    expect(getBattleInviteErrorMessage(new ApiError('Forbidden', 403, ERROR_CODES.FORBIDDEN))).toBe(
      'friends.invite.error.forbidden',
    );
    expect(getBattleInviteErrorMessage(new SocketRequestError('unexpected', ERROR_CODES.INTERNAL_ERROR))).toBe(
      'friends.error.generic',
    );
    expect(getBattleInviteErrorMessage(new Error('plain'))).toBe('friends.error.generic');
    expect(getBattleInviteErrorMessage('string error')).toBe('friends.error.generic');
    expect(getBattleInviteErrorMessage(null)).toBe('friends.error.generic');
  });

  it('uses invitee-specific messages for accept context and keeps defaults for decline', () => {
    const conflict = new SocketRequestError('Player already has an active game', ERROR_CODES.CONFLICT);
    expect(getBattleInviteErrorMessage(conflict, 'accept')).toBe('friends.invite.error.acceptActiveGame');
    expect(getBattleInviteErrorMessage(conflict, 'decline')).toBe('friends.invite.error.activeGame');
    expect(getBattleInviteErrorMessage(new SocketRequestError('Room is full', ERROR_CODES.CONFLICT), 'accept')).toBe(
      'friends.invite.error.roomFull',
    );

    const notFriends = new SocketRequestError('Not friends', ERROR_CODES.NOT_FRIENDS);
    expect(getBattleInviteErrorMessage(notFriends, 'accept')).toBe('friends.invite.error.notFriendsAccept');
    expect(getBattleInviteErrorMessage(notFriends, 'decline')).toBe('friends.error.notFriends');
  });
});
