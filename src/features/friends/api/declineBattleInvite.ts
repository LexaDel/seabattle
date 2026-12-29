import type { BattleInviteEventPayload, BattleInviteView } from '@seabattle/game-protocol';

import { emitWithAck } from '@/shared/api';
import { INVITE_EVENTS } from '@seabattle/game-protocol';

import { getBattleInviteSocket } from './getBattleInviteSocket';

export async function declineBattleInvite(inviteId: string): Promise<BattleInviteView> {
  const socket = getBattleInviteSocket();
  const result = await emitWithAck<BattleInviteEventPayload>(socket, INVITE_EVENTS.DECLINE, { inviteId });
  return result.invite;
}
