import type { BattleInviteSyncResult, BattleInviteView } from '@seabattle/game-protocol';
import type { QueryClient } from '@tanstack/react-query';

import { updateBattleInvitesCache } from './updateBattleInvitesCache';

export interface BattleInviteSyncProtectedIds {
  incoming: ReadonlySet<string>;
  outgoing: ReadonlySet<string>;
}

function buildSnapshotMap(invites: readonly BattleInviteView[]): Record<string, BattleInviteView> {
  const map: Record<string, BattleInviteView> = {};
  for (const invite of invites) {
    if (invite.status !== 'PENDING') {
      continue;
    }

    const existing = map[invite.id];
    if (existing === undefined || existing.version <= invite.version) {
      map[invite.id] = invite;
    }
  }

  return map;
}

export function applyBattleInviteSyncSnapshot(
  queryClient: QueryClient,
  snapshot: BattleInviteSyncResult,
  activeUserId: string,
  protectedIds: BattleInviteSyncProtectedIds,
): void {
  const snapshotIncoming = buildSnapshotMap(
    snapshot.incoming.filter((invite) => invite.invitee.userId === activeUserId),
  );
  const snapshotOutgoing = buildSnapshotMap(
    snapshot.outgoing.filter((invite) => invite.initiator.userId === activeUserId),
  );

  updateBattleInvitesCache(queryClient, (current) => {
    const incoming: Record<string, BattleInviteView> = {};
    for (const [id, fromSnapshot] of Object.entries(snapshotIncoming)) {
      if (!protectedIds.incoming.has(id)) {
        incoming[id] = fromSnapshot;
      }
    }
    for (const [id, existing] of Object.entries(current.incoming)) {
      const fromSnapshot = snapshotIncoming[id];
      if (fromSnapshot !== undefined) {
        if (existing.version > fromSnapshot.version || protectedIds.incoming.has(id)) {
          incoming[id] = existing;
        }
      } else if (protectedIds.incoming.has(id)) {
        incoming[id] = existing;
      }
    }

    const outgoing: Record<string, BattleInviteView> = {};
    for (const [id, fromSnapshot] of Object.entries(snapshotOutgoing)) {
      if (!protectedIds.outgoing.has(id)) {
        outgoing[id] = fromSnapshot;
      }
    }
    for (const [id, existing] of Object.entries(current.outgoing)) {
      const fromSnapshot = snapshotOutgoing[id];
      if (existing.status !== 'PENDING') {
        outgoing[id] = existing;
      } else if (fromSnapshot !== undefined) {
        if (existing.version > fromSnapshot.version || protectedIds.outgoing.has(id)) {
          outgoing[id] = existing;
        }
      } else if (protectedIds.outgoing.has(id)) {
        outgoing[id] = existing;
      }
    }

    return { incoming, outgoing };
  });
}
