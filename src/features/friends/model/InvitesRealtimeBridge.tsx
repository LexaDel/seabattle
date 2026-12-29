import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useSocketEvent } from '@/shared/api';
import { battleInviteEventPayloadSchema, INVITE_EVENTS } from '@seabattle/game-protocol';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { applyIncomingBattleInvite, applyOutgoingBattleInvite, BATTLE_INVITES_QUERY_KEY } from './battleInvitesCache';

export const InvitesRealtimeBridge: FC = () => {
  const queryClient = useQueryClient();
  const { status, user } = useAuth();
  const activeUserId = status === 'authenticated' && user !== null && user.emailVerified ? user.id : null;
  const previousUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const previousUserId = previousUserIdRef.current;

    if (previousUserId === activeUserId) {
      return;
    }

    if (previousUserId !== null) {
      queryClient.removeQueries({ queryKey: BATTLE_INVITES_QUERY_KEY });
    }

    previousUserIdRef.current = activeUserId;
  }, [activeUserId, queryClient]);

  useSocketEvent(INVITE_EVENTS.NEW, (payload: unknown) => {
    if (activeUserId === null) {
      return;
    }

    const parsed = battleInviteEventPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return;
    }

    const { invite } = parsed.data;
    if (invite.invitee.userId !== activeUserId) {
      return;
    }

    applyIncomingBattleInvite(queryClient, invite);
  });

  useSocketEvent(INVITE_EVENTS.UPDATED, (payload: unknown) => {
    if (activeUserId === null) {
      return;
    }

    const parsed = battleInviteEventPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return;
    }

    const { invite } = parsed.data;
    if (invite.invitee.userId === activeUserId) {
      applyIncomingBattleInvite(queryClient, invite);
    }
    if (invite.initiator.userId === activeUserId) {
      applyOutgoingBattleInvite(queryClient, invite);
    }
  });

  return null;
};
