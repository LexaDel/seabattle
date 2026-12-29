import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useSocketEvent } from '@/shared/api';
import { battleInviteEventPayloadSchema, INVITE_EVENTS } from '@seabattle/game-protocol';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { syncBattleInvites } from '../api';
import {
  applyBattleInviteSyncSnapshot,
  applyIncomingBattleInvite,
  applyOutgoingBattleInvite,
  BATTLE_INVITES_QUERY_KEY,
} from './battleInvitesCache';

function collectNewerIds(seqById: ReadonlyMap<string, number>, requestSeq: number): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const [id, seq] of seqById) {
    if (seq > requestSeq) {
      ids.add(id);
    }
  }
  return ids;
}

export const InvitesRealtimeBridge: FC = () => {
  const queryClient = useQueryClient();
  const { status, user } = useAuth();
  const activeUserId = status === 'authenticated' && user !== null && user.emailVerified ? user.id : null;
  const previousUserIdRef = useRef<string | null>(null);
  const activeUserIdRef = useRef<string | null>(activeUserId);
  const seqRef = useRef(0);
  const incomingSeqRef = useRef(new Map<string, number>());
  const outgoingSeqRef = useRef(new Map<string, number>());

  useEffect(() => {
    activeUserIdRef.current = activeUserId;
  }, [activeUserId]);

  useEffect(() => {
    const previousUserId = previousUserIdRef.current;

    if (previousUserId === activeUserId) {
      return;
    }

    if (previousUserId !== null) {
      queryClient.removeQueries({ queryKey: BATTLE_INVITES_QUERY_KEY });
    }

    incomingSeqRef.current.clear();
    outgoingSeqRef.current.clear();
    previousUserIdRef.current = activeUserId;
  }, [activeUserId, queryClient]);

  useSocketEvent('connect', () => {
    if (activeUserId === null) {
      return;
    }

    const requestUserId = activeUserId;
    const requestSeq = ++seqRef.current;

    void syncBattleInvites()
      .then((snapshot) => {
        if (activeUserIdRef.current !== requestUserId) {
          return;
        }

        applyBattleInviteSyncSnapshot(queryClient, snapshot, requestUserId, {
          incoming: collectNewerIds(incomingSeqRef.current, requestSeq),
          outgoing: collectNewerIds(outgoingSeqRef.current, requestSeq),
        });
      })
      .catch(() => {
        // Best-effort sync: live invite:new/invite:updated pushes and local TTL remain fallback.
      });
  });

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

    incomingSeqRef.current.set(invite.id, ++seqRef.current);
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
      incomingSeqRef.current.set(invite.id, ++seqRef.current);
      applyIncomingBattleInvite(queryClient, invite);
    }
    if (invite.initiator.userId === activeUserId) {
      outgoingSeqRef.current.set(invite.id, ++seqRef.current);
      applyOutgoingBattleInvite(queryClient, invite);
    }
  });

  return null;
};
