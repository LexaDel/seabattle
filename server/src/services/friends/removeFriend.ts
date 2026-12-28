import type { PrismaClient } from '../../generated/prisma/client.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { lockUserPairInOrder } from './friendLocks.js';
import { normalizeUserPair } from './friendMappers.js';

export async function removeFriend(
  userId: string,
  friendUserId: string,
  client: PrismaClient = defaultPrisma,
): Promise<void> {
  if (userId === friendUserId) {
    return;
  }

  await client.$transaction(async (tx) => {
    await lockUserPairInOrder(tx, userId, friendUserId);

    const { userLowId, userHighId } = normalizeUserPair(userId, friendUserId);
    await tx.friendship.deleteMany({
      where: { userLowId, userHighId },
    });
  });
}
