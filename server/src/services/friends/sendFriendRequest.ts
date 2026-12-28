import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { FriendsRealtimeNotifier } from './friendsNotifier.js';
import type { SendFriendRequestOutcome } from './model.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { lockUserPairInOrder } from './friendLocks.js';
import { normalizeUserPair, toFriendRequestView } from './friendMappers.js';
import { friendRequestSelect } from './friendSelect.js';

export async function sendFriendRequest(
  userId: string,
  displayNameInput: string,
  client: PrismaClient = defaultPrisma,
  notifier?: FriendsRealtimeNotifier,
): Promise<SendFriendRequestOutcome> {
  const displayName = displayNameInput.trim();

  if (!displayName) {
    throw new ApiError('Display name is required', 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const found = await client.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM users WHERE LOWER(display_name) = LOWER(${displayName}) LIMIT 1
  `;
  const targetId = found[0]?.id;

  if (!targetId) {
    throw new ApiError('User not found', 404, ERROR_CODES.USER_NOT_FOUND);
  }

  if (targetId === userId) {
    throw new ApiError('You cannot send a friend request to yourself', 409, ERROR_CODES.FRIEND_SELF_REQUEST);
  }

  const outcome = await client.$transaction(async (tx) => {
    const lockedIds = await lockUserPairInOrder(tx, userId, targetId);

    if (!lockedIds.has(targetId)) {
      throw new ApiError('User not found', 404, ERROR_CODES.USER_NOT_FOUND);
    }

    if (!lockedIds.has(userId)) {
      throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
    }

    const { userLowId, userHighId } = normalizeUserPair(userId, targetId);
    const existingFriendship = await tx.friendship.findUnique({
      where: { userLowId_userHighId: { userLowId, userHighId } },
      select: { id: true },
    });

    if (existingFriendship) {
      throw new ApiError('You are already friends with this user', 409, ERROR_CODES.ALREADY_FRIENDS);
    }

    const pending = await tx.friendRequest.findFirst({
      where: {
        status: 'PENDING',
        OR: [
          { senderId: userId, receiverId: targetId },
          { senderId: targetId, receiverId: userId },
        ],
      },
      select: friendRequestSelect,
    });

    if (pending) {
      if (pending.senderId === userId) {
        return { request: toFriendRequestView(pending), created: false, autoAccepted: false };
      }

      const now = new Date();
      const accepted = await tx.friendRequest.updateMany({
        where: { id: pending.id, status: 'PENDING' },
        data: { status: 'ACCEPTED', respondedAt: now, updatedAt: now },
      });

      if (accepted.count === 1) {
        await tx.friendship.upsert({
          where: { userLowId_userHighId: { userLowId, userHighId } },
          create: { userLowId, userHighId },
          update: {},
        });

        return {
          request: toFriendRequestView({ ...pending, status: 'ACCEPTED', respondedAt: now, updatedAt: now }),
          created: false,
          autoAccepted: true,
        };
      }

      const current = await tx.friendRequest.findUnique({
        where: { id: pending.id },
        select: friendRequestSelect,
      });

      if (!current || current.status !== 'ACCEPTED') {
        throw new ApiError('Friend request has already been processed', 409, ERROR_CODES.FRIEND_REQUEST_PROCESSED);
      }

      const friendship = await tx.friendship.findUnique({
        where: { userLowId_userHighId: { userLowId, userHighId } },
        select: { id: true },
      });

      if (!friendship) {
        throw new ApiError('Friend request has already been processed', 409, ERROR_CODES.FRIEND_REQUEST_PROCESSED);
      }

      return { request: toFriendRequestView(current), created: false, autoAccepted: true };
    }

    const created = await tx.friendRequest.create({
      data: { senderId: userId, receiverId: targetId, status: 'PENDING' },
      select: friendRequestSelect,
    });

    return { request: toFriendRequestView(created), created: true, autoAccepted: false };
  });

  if (notifier) {
    if (outcome.created) {
      notifier.requestNew(outcome.request);
    } else if (outcome.autoAccepted) {
      notifier.requestUpdated(outcome.request);
    }
  }

  return outcome;
}
