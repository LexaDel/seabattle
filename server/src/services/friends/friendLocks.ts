import type { Prisma } from '../../generated/prisma/client.js';

import { normalizeUserPair } from './friendMappers.js';

// Locks user rows in deterministic lexicographic order (userLowId first) to serialize
// pair-level state transitions without deadlocks between opposing directions.
export async function lockUserPairInOrder(
  tx: Prisma.TransactionClient,
  userIdA: string,
  userIdB: string,
): Promise<Set<string>> {
  const { userLowId, userHighId } = normalizeUserPair(userIdA, userIdB);
  const idsToLock = userLowId === userHighId ? [userLowId] : [userLowId, userHighId];
  const lockedIds = new Set<string>();

  for (const id of idsToLock) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users WHERE id = ${id} FOR UPDATE
    `;

    for (const row of rows) {
      lockedIds.add(row.id);
    }
  }

  return lockedIds;
}
