import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { FriendsRealtimeNotifier } from './friendsNotifier.js';
import type { FriendRequestView } from './model.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { toFriendRequestView } from './friendMappers.js';
import { friendRequestSelect } from './friendSelect.js';

export async function declineFriendRequest(
  userId: string,
  requestId: string,
  client: PrismaClient = defaultPrisma,
  notifier?: FriendsRealtimeNotifier,
): Promise<{ request: FriendRequestView }> {
  let notifyRequest: FriendRequestView | null = null;

  const result = await client.$transaction(async (tx) => {
    const existing = await tx.friendRequest.findFirst({
      where: { id: requestId, receiverId: userId },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new ApiError('Friend request not found', 404, ERROR_CODES.NOT_FOUND);
    }

    if (existing.status === 'PENDING') {
      const now = new Date();
      const updated = await tx.friendRequest.updateMany({
        where: { id: requestId, receiverId: userId, status: 'PENDING' },
        data: { status: 'DECLINED', respondedAt: now, updatedAt: now },
      });

      if (updated.count === 1) {
        const declined = await tx.friendRequest.findUniqueOrThrow({
          where: { id: requestId },
          select: friendRequestSelect,
        });

        const view = toFriendRequestView(declined);
        if (notifier) {
          notifyRequest = view;
        }
        return { request: view };
      }
    }

    const current = await tx.friendRequest.findFirst({
      where: { id: requestId, receiverId: userId },
      select: friendRequestSelect,
    });

    if (!current) {
      throw new ApiError('Friend request not found', 404, ERROR_CODES.NOT_FOUND);
    }

    if (current.status !== 'DECLINED') {
      throw new ApiError('Friend request has already been processed', 409, ERROR_CODES.FRIEND_REQUEST_PROCESSED);
    }

    return { request: toFriendRequestView(current) };
  });

  if (notifier && notifyRequest) {
    notifier.requestUpdated(notifyRequest);
  }

  return result;
}
