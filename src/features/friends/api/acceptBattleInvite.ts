import type { RoomView } from '@seabattle/game-protocol';

import { emitWithAck } from '@/shared/api';
import { INVITE_EVENTS } from '@seabattle/game-protocol';

import { getBattleInviteSocket } from './getBattleInviteSocket';

export async function acceptBattleInvite(inviteId: string): Promise<RoomView> {
  const socket = getBattleInviteSocket();
  return emitWithAck<RoomView>(socket, INVITE_EVENTS.ACCEPT, { inviteId });
}
