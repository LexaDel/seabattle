import type { Prisma } from '../../generated/prisma/client.js';

export const friendRequestUserSelect = {
  id: true,
  displayName: true,
} as const;

export const friendRequestSelect = {
  id: true,
  senderId: true,
  receiverId: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  respondedAt: true,
  sender: { select: friendRequestUserSelect },
  receiver: { select: friendRequestUserSelect },
} as const;

export type FriendRequestRecord = Prisma.FriendRequestGetPayload<{ select: typeof friendRequestSelect }>;

export const friendshipWithUsersSelect = {
  id: true,
  userLowId: true,
  userHighId: true,
  createdAt: true,
  lowUser: { select: { id: true, displayName: true, presenceMode: true } },
  highUser: { select: { id: true, displayName: true, presenceMode: true } },
} as const;

export type FriendshipWithUsersRecord = Prisma.FriendshipGetPayload<{ select: typeof friendshipWithUsersSelect }>;

export const friendshipPairSelect = {
  id: true,
  userLowId: true,
  createdAt: true,
  lowUser: { select: friendRequestUserSelect },
  highUser: { select: friendRequestUserSelect },
} as const;

export type FriendshipPairRecord = Prisma.FriendshipGetPayload<{ select: typeof friendshipPairSelect }>;
