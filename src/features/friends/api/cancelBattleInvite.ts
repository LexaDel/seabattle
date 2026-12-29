import type { BattleInviteEventPayload, BattleInviteView } from '@seabattle/game-protocol';

import { emitWithAck } from '@/shared/api';
import { INVITE_EVENTS } from '@seabattle/game-protocol';

import { getBattleInviteSocket } from './getBattleInviteSocket';

export async function cancelBattleInvite(inviteId: string): Promise<BattleInviteView> {
  const socket = getBattleInviteSocket();
  const result = await emitWithAck<BattleInviteEventPayload>(socket, INVITE_EVENTS.CANCEL, { inviteId });
  return result.invite;
}
