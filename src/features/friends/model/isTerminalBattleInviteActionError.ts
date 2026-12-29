import type { ErrorCode } from '@seabattle/game-protocol';

import { ERROR_CODES, extractErrorCode } from '@seabattle/game-protocol';

const TERMINAL_ACTION_ERROR_CODES: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  ERROR_CODES.INVITE_EXPIRED,
  ERROR_CODES.INVITE_NOT_PENDING,
  ERROR_CODES.GONE,
  ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
  ERROR_CODES.NOT_FOUND,
  ERROR_CODES.NOT_FRIENDS,
]);

export function isTerminalBattleInviteActionError(error: unknown): boolean {
  const code = extractErrorCode(error);
  return code !== null && TERMINAL_ACTION_ERROR_CODES.has(code);
}
