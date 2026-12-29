import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteView, RoomView } from '@seabattle/game-protocol';

import { getCurrentLobbyRoom, storeLobbyRoomView } from '@/features/online-lobby';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import type { BattleInviteErrorContext } from './battleInviteErrors';
import type { BattleInvitesCache } from './types';

import { useAcceptBattleInviteMutation, useDeclineBattleInviteMutation } from '../api';
import { BATTLE_INVITES_QUERY_KEY, removeIncomingBattleInvite } from './battleInvitesCache';
import { findRecoverableJoinedRoom } from './findRecoverableJoinedRoom';
import { getNextInviteExpiryMs } from './getNextInviteExpiryMs';
import { resolveIncomingInviteError } from './resolveIncomingInviteError';
import { selectIncomingBattleInviteQueue } from './selectIncomingBattleInviteQueue';
import { useBattleInvitesCache } from './useBattleInvitesCache';
import { useIncomingBattleInviteNotice } from './useIncomingBattleInviteNotice';
import { useIncomingInviteOutcomeNotices } from './useIncomingInviteOutcomeNotices';
import { useInviteExpiryClock } from './useInviteExpiryClock';

export interface UseIncomingBattleInviteOptions {
  enabled?: boolean;
  onAccepted?: (room: RoomView) => void;
}

export function useIncomingBattleInvite(options: UseIncomingBattleInviteOptions = {}) {
  const { enabled = true, onAccepted } = options;
  const queryClient = useQueryClient();
  const cache = useBattleInvitesCache();
  const { mutateAsync: acceptInviteById, isPending: isAccepting } = useAcceptBattleInviteMutation();
  const { mutateAsync: declineInviteById, isPending: isDeclining } = useDeclineBattleInviteMutation();
  const { noticeMessageKey, noticeValues, showNotice } = useIncomingBattleInviteNotice(enabled);

  const [errorState, setErrorState] = useState<{ inviteId: string; messageKey: MessageKey } | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState<BattleInviteView | null>(null);
  const inFlightRef = useRef(false);
  const enabledRef = useRef(enabled);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const nextExpiryMs = enabled ? getNextInviteExpiryMs(Object.values(cache.incoming)) : null;
  const nowMs = useInviteExpiryClock(nextExpiryMs);
  const { reportAccepted, reportDeclined } = useIncomingInviteOutcomeNotices({
    enabled,
    incoming: cache.incoming,
    nowMs,
    showNotice,
  });

  // Pin modal to the accepting invite: server emits room:state and invite:updated (ACCEPTED) before ack,
  // so without pinning the dialog would switch to the next queued invite while still in pending.
  const queue = enabled ? selectIncomingBattleInviteQueue(cache.incoming, nowMs, acceptingInvite) : [];
  const invite = queue[0] ?? null;
  const queueSize = queue.length;

  const errorMessageKey =
    invite !== null && errorState !== null && errorState.inviteId === invite.id ? errorState.messageKey : null;

  const applyActionError = (error: unknown, inviteId: string, context: BattleInviteErrorContext): void => {
    const stillPending =
      queryClient.getQueryData<BattleInvitesCache>(BATTLE_INVITES_QUERY_KEY)?.incoming[inviteId]?.status === 'PENDING';
    const resolution = resolveIncomingInviteError(error, context, stillPending);

    if (resolution.action === 'inline') {
      setErrorState({ inviteId, messageKey: resolution.messageKey });
      return;
    }

    removeIncomingBattleInvite(queryClient, inviteId);
    showNotice(resolution.messageKey);
  };

  const completeAccept = (inviteId: string, room: RoomView): void => {
    reportAccepted(inviteId);
    removeIncomingBattleInvite(queryClient, inviteId);
    if (enabledRef.current) {
      storeLobbyRoomView(room);
      onAccepted?.(room);
    }
  };

  async function accept(): Promise<void> {
    if (!enabled || invite === null || inFlightRef.current) {
      return;
    }

    const targetInvite = invite;
    inFlightRef.current = true;
    setErrorState(null);
    setAcceptingInvite(targetInvite);

    try {
      const room = await acceptInviteById(targetInvite.id);
      completeAccept(targetInvite.id, room);
    } catch (error) {
      // Server joins socket to room (room:state) before sending ack: if ack is lost on the network
      // after the room was already joined, treat it idempotently as success and open that room's lobby.
      const recoverableRoom = findRecoverableJoinedRoom(error, targetInvite.roomCode, getCurrentLobbyRoom());
      if (recoverableRoom !== null) {
        completeAccept(targetInvite.id, recoverableRoom);
      } else {
        applyActionError(error, targetInvite.id, 'accept');
      }
    } finally {
      inFlightRef.current = false;
      setAcceptingInvite(null);
    }
  }

  async function decline(): Promise<void> {
    if (!enabled || invite === null || inFlightRef.current) {
      return;
    }

    const targetInvite = invite;
    const targetId = targetInvite.id;
    inFlightRef.current = true;
    setErrorState(null);

    try {
      await declineInviteById(targetId);
      reportDeclined(targetId, targetInvite.initiator.displayName);
    } catch (error) {
      applyActionError(error, targetId, 'decline');
    } finally {
      inFlightRef.current = false;
    }
  }

  return {
    invite,
    queueSize,
    isAccepting,
    isDeclining,
    errorMessageKey,
    noticeMessageKey,
    noticeValues,
    accept,
    decline,
  };
}
