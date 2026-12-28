import type { BattleInviteView } from '@seabattle/game-protocol';

import type { InviteWithPartiesRecord } from './inviteSelect.js';

export function toBattleInviteView(record: InviteWithPartiesRecord): BattleInviteView {
  return {
    id: record.id,
    roomCode: record.game.roomCode,
    initiator: { userId: record.initiator.id, displayName: record.initiator.displayName },
    invitee: { userId: record.invitee.id, displayName: record.invitee.displayName },
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    expiresAt: record.expiresAt.toISOString(),
    respondedAt: record.respondedAt ? record.respondedAt.toISOString() : null,
    version: record.version,
  };
}
