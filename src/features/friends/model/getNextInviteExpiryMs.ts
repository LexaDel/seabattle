import type { BattleInviteView } from '@seabattle/game-protocol';

export function getNextInviteExpiryMs(invites: readonly BattleInviteView[]): number | null {
  let minMs: number | null = null;

  for (const item of invites) {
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
