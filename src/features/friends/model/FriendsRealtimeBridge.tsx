import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useSocketEvent } from '@/shared/api';
import {
  FRIENDS_EVENTS,
  friendRequestEventPayloadSchema,
  friendsFriendRemovedPayloadSchema,
  friendsPresenceUpdatedSchema,
} from '@seabattle/game-protocol';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import {
  applyFriendPresenceUpdate,
  applyFriendRequestUpdate,
  FRIENDS_QUERY_KEY,
  removeFriendFromCache,
} from './friendsCache';

export const FriendsRealtimeBridge: FC = () => {
  const queryClient = useQueryClient();
  const { status, user } = useAuth();
  const activeUserId = status === 'authenticated' && user !== null && user.emailVerified ? user.id : null;
  const previousUserIdRef = useRef<string | null>(null);
  const hasConnectedRef = useRef(false);

  useEffect(() => {
    const previousUserId = previousUserIdRef.current;

    if (previousUserId === activeUserId) {
      return;
    }

    if (previousUserId !== null) {
      queryClient.removeQueries({ queryKey: FRIENDS_QUERY_KEY });
    }

    hasConnectedRef.current = false;
    previousUserIdRef.current = activeUserId;
  }, [activeUserId, queryClient]);

  useSocketEvent('connect', () => {
    if (activeUserId === null) {
      return;
    }

    if (hasConnectedRef.current) {
      void queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY });
      return;
    }

    hasConnectedRef.current = true;
  });

  useSocketEvent(FRIENDS_EVENTS.PRESENCE_UPDATED, (payload: unknown) => {
    const parsed = friendsPresenceUpdatedSchema.safeParse(payload);

    if (!parsed.success) {
      return;
    }

    applyFriendPresenceUpdate(queryClient, parsed.data);
  });

  useSocketEvent(FRIENDS_EVENTS.REQUEST_NEW, (payload: unknown) => {
    if (activeUserId === null) {
      return;
    }

    const parsed = friendRequestEventPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return;
    }

    applyFriendRequestUpdate(queryClient, parsed.data.request, activeUserId);
  });

  useSocketEvent(FRIENDS_EVENTS.REQUEST_UPDATED, (payload: unknown) => {
    if (activeUserId === null) {
      return;
    }

    const parsed = friendRequestEventPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return;
    }

    applyFriendRequestUpdate(queryClient, parsed.data.request, activeUserId);

    // Passive side and other tabs do not run the accept mutation, so refetch authoritative friends list.
    if (parsed.data.request.status === 'ACCEPTED') {
      void queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY });
    }
  });

  useSocketEvent(FRIENDS_EVENTS.FRIEND_REMOVED, (payload: unknown) => {
    const parsed = friendsFriendRemovedPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return;
    }

    removeFriendFromCache(queryClient, parsed.data.friendId);
  });

  return null;
};
