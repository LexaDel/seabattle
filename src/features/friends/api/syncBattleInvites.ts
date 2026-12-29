import type { BattleInviteSyncResult } from '@seabattle/game-protocol';

import { emitWithAck, SOCKET_DEFAULT_ERROR_MESSAGE, SocketRequestError } from '@/shared/api';
import { ERROR_CODES, INVITE_EVENTS, battleInviteSyncResultSchema } from '@seabattle/game-protocol';

import { getBattleInviteSocket } from './getBattleInviteSocket';

export async function syncBattleInvites(): Promise<BattleInviteSyncResult> {
  const socket = getBattleInviteSocket();
  const response = await emitWithAck<BattleInviteSyncResult>(socket, INVITE_EVENTS.SYNC, {});
  const parsed = battleInviteSyncResultSchema.safeParse(response);

  if (!parsed.success) {
    throw new SocketRequestError(SOCKET_DEFAULT_ERROR_MESSAGE, ERROR_CODES.VALIDATION_ERROR);
  }

  return parsed.data;
}
