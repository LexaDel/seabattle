import type { FriendRequestRecord, FriendshipPairRecord, FriendshipWithUsersRecord } from './friendSelect.js';
import type { FriendRequestView, FriendView, FriendshipView } from './model.js';

export function normalizeUserPair(userIdA: string, userIdB: string): { userLowId: string; userHighId: string } {
  return userIdA < userIdB ? { userLowId: userIdA, userHighId: userIdB } : { userLowId: userIdB, userHighId: userIdA };
}

export function pickFriendUserFromPair<T extends { id: string; displayName: string }>(
  lowUser: T,
  highUser: T,
  userLowId: string,
  currentUserId: string,
): T {
  return userLowId === currentUserId ? highUser : lowUser;
}

export function toFriendRequestView(record: FriendRequestRecord): FriendRequestView {
  return {
    id: record.id,
    sender: { userId: record.sender.id, displayName: record.sender.displayName },
    receiver: { userId: record.receiver.id, displayName: record.receiver.displayName },
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    respondedAt: record.respondedAt ? record.respondedAt.toISOString() : null,
  };
}

export function toFriendView(
  record: FriendshipWithUsersRecord,
  currentUserId: string,
  isConnected: (userId: string) => boolean,
): FriendView | null {
  if (record.userLowId !== currentUserId && record.userHighId !== currentUserId) {
    return null;
  }

  const friendUser = pickFriendUserFromPair(record.lowUser, record.highUser, record.userLowId, currentUserId);

  return {
    userId: friendUser.id,
    displayName: friendUser.displayName,
    online: friendUser.presenceMode !== 'INVISIBLE' && isConnected(friendUser.id),
  };
}

export function toFriendshipView(
  friendship: { id: string; createdAt: Date },
  friendUser: { id: string; displayName: string },
): FriendshipView {
  return {
    id: friendship.id,
    userId: friendUser.id,
    displayName: friendUser.displayName,
    createdAt: friendship.createdAt.toISOString(),
  };
}

export function toFriendshipViewFromPairRecord(record: FriendshipPairRecord, currentUserId: string): FriendshipView {
  const friendUser = pickFriendUserFromPair(record.lowUser, record.highUser, record.userLowId, currentUserId);
  return toFriendshipView(record, friendUser);
}
