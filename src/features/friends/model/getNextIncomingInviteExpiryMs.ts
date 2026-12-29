import type { BattleInviteView } from '@seabattle/game-protocol';

export function getNextIncomingInviteExpiryMs(incoming: Record<string, BattleInviteView>): number | null {
  let minMs: number | null = null;

  for (const item of Object.values(incoming)) {
    if (item.status !== 'PENDING') {
      continue;
    }

    const expiresMs = Date.parse(item.expiresAt);
    if (Number.isFinite(expiresMs) && (minMs === null || expiresMs < minMs)) {
      minMs = expiresMs;
    }
  }

  return minMs;
}
