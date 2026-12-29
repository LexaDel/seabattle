import type { BattleInviteEventPayload, BattleInviteView } from '@seabattle/game-protocol';

import { emitWithAck } from '@/shared/api';
import { INVITE_EVENTS } from '@seabattle/game-protocol';

import type { SendBattleInviteInput } from '../model/types';

import { getBattleInviteSocket } from './getBattleInviteSocket';
import { resolveInviteRoomForInvite } from './resolveInviteRoomForInvite';

export async function sendBattleInviteToFriend(input: SendBattleInviteInput): Promise<BattleInviteView> {
  const roomCode = await resolveInviteRoomForInvite(input.currentUserId);
  const socket = getBattleInviteSocket();
  const result = await emitWithAck<BattleInviteEventPayload>(socket, INVITE_EVENTS.SEND, {
    roomCode,
    inviteeId: input.inviteeId,
  });
  return result.invite;
}
