import { ApiError, SocketRequestError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { isTerminalBattleInviteActionError } from './isTerminalBattleInviteActionError';

describe('isTerminalBattleInviteActionError', () => {
  it('returns true for terminal invite lifecycle errors', () => {
    const codes = [
      ERROR_CODES.INVITE_EXPIRED,
      ERROR_CODES.INVITE_NOT_PENDING,
      ERROR_CODES.GONE,
      ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
      ERROR_CODES.NOT_FOUND,
      ERROR_CODES.NOT_FRIENDS,
    ];

    for (const code of codes) {
      expect(isTerminalBattleInviteActionError(new SocketRequestError('msg', code))).toBe(true);
      expect(isTerminalBattleInviteActionError(new ApiError('msg', 400, code))).toBe(true);
    }
  });

  it('returns false for retriable errors and unknown errors', () => {
    expect(isTerminalBattleInviteActionError(new SocketRequestError('conflict', ERROR_CODES.CONFLICT))).toBe(false);
    expect(isTerminalBattleInviteActionError(new SocketRequestError('rate', ERROR_CODES.RATE_LIMITED))).toBe(false);
    expect(isTerminalBattleInviteActionError(new Error('plain'))).toBe(false);
    expect(isTerminalBattleInviteActionError(null)).toBe(false);
  });
});
