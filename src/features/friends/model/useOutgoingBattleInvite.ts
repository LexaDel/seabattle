import type { MessageKey } from '@/shared/i18n';

import { useEffect, useRef, useState } from 'react';

import type { FriendView } from './types';

import { useCancelBattleInviteMutation, useSendBattleInviteMutation } from '../api';
import { getBattleInviteErrorMessage } from './battleInviteErrors';
import { getNextInviteExpiryMs } from './getNextInviteExpiryMs';
import { useBattleInvitesCache } from './useBattleInvitesCache';
import { useInviteExpiryClock } from './useInviteExpiryClock';

export interface UseOutgoingBattleInviteOptions {
  currentUserId?: string;
  onOpenOnlineLobby?: () => void;
}

export interface OutgoingInviteError {
  friendUserId: string | null;
  messageKey: MessageKey;
}

type FailedAction = { type: 'send'; friend: FriendView } | { type: 'cancel'; inviteId: string; friendUserId: string };

export function useOutgoingBattleInvite(options: UseOutgoingBattleInviteOptions = {}) {
  const { currentUserId, onOpenOnlineLobby } = options;
  const cache = useBattleInvitesCache();
  const sendMutation = useSendBattleInviteMutation();
  const cancelMutation = useCancelBattleInviteMutation();

  const [actionError, setActionError] = useState<OutgoingInviteError | null>(null);
  const inFlightRef = useRef(false);
  const lastActionRef = useRef<FailedAction | null>(null);
  const trackedSentIdsRef = useRef<Set<string>>(new Set());

  const outgoingValues = Object.values(cache.outgoing);
  const nowMs = useInviteExpiryClock(getNextInviteExpiryMs(outgoingValues));
  const outgoingAll = outgoingValues.toSorted(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
  // Locally expired PENDING is no longer an active invite for other rows before the server EXPIRED push arrives.
  const candidatePending =
    outgoingAll.find((item) => item.status === 'PENDING' && Date.parse(item.expiresAt) > nowMs) ?? null;
  const displayInvite = candidatePending ?? outgoingAll[0] ?? null;

  useEffect(() => {
    for (const invite of Object.values(cache.outgoing)) {
      if (invite.status === 'ACCEPTED' && trackedSentIdsRef.current.has(invite.id)) {
        trackedSentIdsRef.current.delete(invite.id);
        onOpenOnlineLobby?.();
        break;
      }
    }
  }, [cache.outgoing, onOpenOnlineLobby]);

  async function sendInvite(friend: FriendView): Promise<void> {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setActionError(null);
    lastActionRef.current = { type: 'send', friend };

    try {
      const sent = await sendMutation.mutateAsync({ inviteeId: friend.userId, currentUserId });
      trackedSentIdsRef.current.add(sent.id);
      lastActionRef.current = null;
    } catch (error) {
      setActionError({ friendUserId: friend.userId, messageKey: getBattleInviteErrorMessage(error) });
    } finally {
      inFlightRef.current = false;
    }
  }

  async function cancelById(inviteId: string, friendUserId: string): Promise<void> {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setActionError(null);
    lastActionRef.current = { type: 'cancel', inviteId, friendUserId };

    try {
      await cancelMutation.mutateAsync(inviteId);
      lastActionRef.current = null;
    } catch (error) {
      setActionError({ friendUserId, messageKey: getBattleInviteErrorMessage(error) });
    } finally {
      inFlightRef.current = false;
    }
  }

  async function cancelActiveInvite(): Promise<void> {
    if (candidatePending === null) {
      return;
    }
    await cancelById(candidatePending.id, candidatePending.invitee.userId);
  }

  async function retryLastAction(): Promise<void> {
    const last = lastActionRef.current;
    if (last === null) {
      return;
    }
    if (last.type === 'send') {
      await sendInvite(last.friend);
    } else {
      await cancelById(last.inviteId, last.friendUserId);
    }
  }

  return {
    outgoingInvite: displayInvite,
    activeInviteUserId: candidatePending?.invitee.userId ?? null,
    isSending: sendMutation.isPending,
    sendingFriendUserId: sendMutation.isPending ? (sendMutation.variables?.inviteeId ?? null) : null,
    isCancelling: cancelMutation.isPending,
    error: actionError,
    sendInvite,
    cancelActiveInvite,
    retryLastAction,
  };
}
