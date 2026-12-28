import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { FriendshipView } from './model.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeUserPair, toFriendshipViewFromPairRecord } from './friendMappers.js';
import { friendshipPairSelect } from './friendSelect.js';

export async function acceptFriendRequest(
  userId: string,
  requestId: string,
  client: PrismaClient = defaultPrisma,
): Promise<{ friendship: FriendshipView }> {
  return client.$transaction(async (tx) => {
    const existing = await tx.friendRequest.findFirst({
      where: { id: requestId, receiverId: userId },
      select: { id: true, status: true, senderId: true },
    });

    if (!existing) {
      throw new ApiError('Friend request not found', 404, ERROR_CODES.NOT_FOUND);
    }

    const now = new Date();
    const { userLowId, userHighId } = normalizeUserPair(userId, existing.senderId);

    if (existing.status === 'PENDING') {
      const updated = await tx.friendRequest.updateMany({
        where: { id: requestId, receiverId: userId, status: 'PENDING' },
        data: { status: 'ACCEPTED', respondedAt: now, updatedAt: now },
      });

      if (updated.count === 1) {
        const friendship = await tx.friendship.upsert({
          where: { userLowId_userHighId: { userLowId, userHighId } },
          create: { userLowId, userHighId },
          update: {},
          select: friendshipPairSelect,
        });

        return { friendship: toFriendshipViewFromPairRecord(friendship, userId) };
      }
    }

    // Idempotent replay or lost CAS race: PostgreSQL updateMany waited for the competing
    // transaction to commit, so reading now sees its committed status.
    const current = await tx.friendRequest.findFirst({
      where: { id: requestId, receiverId: userId },
      select: { id: true, status: true, senderId: true },
    });

    if (!current) {
      throw new ApiError('Friend request not found', 404, ERROR_CODES.NOT_FOUND);
    }

    if (current.status !== 'ACCEPTED') {
      throw new ApiError('Friend request has already been processed', 409, ERROR_CODES.FRIEND_REQUEST_PROCESSED);
    }

    const friendship = await tx.friendship.findUnique({
      where: { userLowId_userHighId: { userLowId, userHighId } },
      select: friendshipPairSelect,
    });

    if (!friendship) {
      throw new ApiError('Friend request has already been processed', 409, ERROR_CODES.FRIEND_REQUEST_PROCESSED);
    }

    return { friendship: toFriendshipViewFromPairRecord(friendship, userId) };
  });
}
