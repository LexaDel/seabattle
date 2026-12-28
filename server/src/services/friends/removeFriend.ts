import type { BattleInviteView } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { lockUserPairInOrder } from './friendLocks.js';
import { normalizeUserPair } from './friendMappers.js';

export interface RemoveFriendCommitResult {
  deletedFriendshipCount: number;
  cancelledInvites: BattleInviteView[];
}

export interface RemoveFriendHooks {
  onCommitted?: (result: RemoveFriendCommitResult) => void | Promise<void>;
}

export async function removeFriend(
  userId: string,
  friendUserId: string,
  client: PrismaClient = defaultPrisma,
  hooks?: RemoveFriendHooks,
): Promise<void> {
  if (userId === friendUserId) {
    return;
  }

  const committed = await client.$transaction(async (tx): Promise<RemoveFriendCommitResult> => {
    await lockUserPairInOrder(tx, userId, friendUserId);

    const { userLowId, userHighId } = normalizeUserPair(userId, friendUserId);

    const pendingInvites = await tx.battleInvite.findMany({
      where: {
        status: 'PENDING',
        OR: [
          { initiatorId: userId, inviteeId: friendUserId },
          { initiatorId: friendUserId, inviteeId: userId },
        ],
      },
      select: {
        id: true,
        version: true,
        createdAt: true,
        expiresAt: true,
        initiatorId: true,
        inviteeId: true,
        initiator: { select: { id: true, displayName: true } },
        invitee: { select: { id: true, displayName: true } },
        game: { select: { roomCode: true } },
      },
    });

    const deleted = await tx.friendship.deleteMany({
      where: { userLowId, userHighId },
    });

    const now = new Date();
    const nowIso = now.toISOString();

    if (pendingInvites.length > 0) {
      await tx.battleInvite.updateMany({
        where: { id: { in: pendingInvites.map((row) => row.id) }, status: 'PENDING' },
        data: { status: 'CANCELLED', respondedAt: now, version: { increment: 1 } },
      });
    }

    const cancelledInvites: BattleInviteView[] = pendingInvites.map((row) => ({
      id: row.id,
      roomCode: row.game.roomCode,
      initiator: { userId: row.initiator.id, displayName: row.initiator.displayName },
      invitee: { userId: row.invitee.id, displayName: row.invitee.displayName },
      status: 'CANCELLED',
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      respondedAt: nowIso,
      version: row.version + 1,
    }));

    return { deletedFriendshipCount: deleted.count, cancelledInvites };
  });

  if (hooks?.onCommitted) {
    await hooks.onCommitted(committed);
  }
}
