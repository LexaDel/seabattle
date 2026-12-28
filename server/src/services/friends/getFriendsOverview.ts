import type { PrismaClient } from '../../generated/prisma/client.js';
import type { FriendView, FriendsOverview } from './model.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { defaultPresenceService } from '../presence/index.js';
import { toFriendRequestView, toFriendView } from './friendMappers.js';
import { friendRequestSelect, friendshipWithUsersSelect } from './friendSelect.js';

export async function getFriendsOverview(
  userId: string,
  client: PrismaClient = defaultPrisma,
  isPresent: (userId: string) => boolean = (id) => defaultPresenceService.isPresent(id),
): Promise<FriendsOverview> {
  const [friendships, pendingRequests] = await Promise.all([
    client.friendship.findMany({
      where: { OR: [{ userLowId: userId }, { userHighId: userId }] },
      select: friendshipWithUsersSelect,
    }),
    client.friendRequest.findMany({
      where: {
        status: 'PENDING',
        OR: [{ receiverId: userId }, { senderId: userId }],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: friendRequestSelect,
    }),
  ]);

  const friends = friendships
    .map((row) => toFriendView(row, userId, isPresent))
    .filter((friend): friend is FriendView => friend !== null)
    .toSorted((a, b) => {
      const leftName = a.displayName.toLowerCase();
      const rightName = b.displayName.toLowerCase();

      if (leftName < rightName) return -1;
      if (leftName > rightName) return 1;
      if (a.userId < b.userId) return -1;
      if (a.userId > b.userId) return 1;
      return 0;
    });

  const incoming: FriendsOverview['incoming'] = [];
  const outgoing: FriendsOverview['outgoing'] = [];

  for (const row of pendingRequests) {
    const view = toFriendRequestView(row);

    if (row.receiverId === userId) {
      incoming.push(view);
    } else if (row.senderId === userId) {
      outgoing.push(view);
    }
  }

  return { friends, incoming, outgoing };
}
