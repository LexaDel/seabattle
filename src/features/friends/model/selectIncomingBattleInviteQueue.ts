import type { BattleInviteView } from '@seabattle/game-protocol';

export function selectIncomingBattleInviteQueue(
  incoming: Record<string, BattleInviteView>,
  nowMs: number,
  pinnedInvite: BattleInviteView | null = null,
): BattleInviteView[] {
  const liveQueue = Object.values(incoming)
    .filter((item) => {
      if (item.status !== 'PENDING') {
        return false;
      }
      const expiresMs = Date.parse(item.expiresAt);
      return Number.isFinite(expiresMs) && expiresMs > nowMs;
    })
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  if (pinnedInvite === null) {
    return liveQueue;
  }

  return [pinnedInvite, ...liveQueue.filter((item) => item.id !== pinnedInvite.id)];
}
