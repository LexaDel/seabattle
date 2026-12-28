import { FRIENDS_EVENTS } from '@seabattle/game-protocol';

import type { FriendRequestView } from './model.js';

export interface FriendsRealtimeNotifier {
  requestNew(request: FriendRequestView): void;
  requestUpdated(request: FriendRequestView): void;
  friendRemoved(recipientUserId: string, friendId: string): void;
}

export type RealtimeUserEmitter = (userId: string, event: string, payload: unknown) => void;

export function createFriendsRealtimeNotifier(emitToUser: RealtimeUserEmitter): FriendsRealtimeNotifier {
  return {
    requestNew(request) {
      emitToUser(request.receiver.userId, FRIENDS_EVENTS.REQUEST_NEW, { request });
    },
    requestUpdated(request) {
      for (const userId of new Set([request.sender.userId, request.receiver.userId])) {
        emitToUser(userId, FRIENDS_EVENTS.REQUEST_UPDATED, { request });
      }
    },
    friendRemoved(recipientUserId, friendId) {
      emitToUser(recipientUserId, FRIENDS_EVENTS.FRIEND_REMOVED, { friendId });
    },
  };
}
