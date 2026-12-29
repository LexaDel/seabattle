import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteView, RoomView } from '@seabattle/game-protocol';

import { getCurrentLobbyRoom, storeLobbyRoomView } from '@/features/online-lobby';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import type { BattleInvitesCache } from './types';

import { useAcceptBattleInviteMutation, useDeclineBattleInviteMutation } from '../api';
import { getBattleInviteErrorMessage } from './battleInviteErrors';
import { BATTLE_INVITES_QUERY_KEY, removeIncomingBattleInvite } from './battleInvitesCache';
import { findRecoverableJoinedRoom } from './findRecoverableJoinedRoom';
import { isTerminalBattleInviteActionError } from './isTerminalBattleInviteActionError';
import { useBattleInvitesCache } from './useBattleInvitesCache';

const EXPIRY_CHECK_INTERVAL_MS = 1000;
const NOTICE_DURATION_MS = 6000;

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

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [errorState, setErrorState] = useState<{ inviteId: string; messageKey: MessageKey } | null>(null);
  const [noticeState, setNoticeState] = useState<{ id: number; messageKey: MessageKey } | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState<BattleInviteView | null>(null);
  const noticeIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const enabledRef = useRef(enabled);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const pendingIncoming = enabled
    ? Object.values(cache.incoming)
        .filter((item) => item.status === 'PENDING')
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    : [];

  const nextExpiryMs = pendingIncoming.reduce<number | null>((minMs, item) => {
    const expiresMs = Date.parse(item.expiresAt);
    if (!Number.isFinite(expiresMs)) {
      return minMs;
    }
    return minMs === null || expiresMs < minMs ? expiresMs : minMs;
  }, null);

  useEffect(() => {
    if (!enabled || nextExpiryMs === null) {
      return undefined;
    }

    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, EXPIRY_CHECK_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [enabled, nextExpiryMs]);

  useEffect(() => {
    if (noticeState === null) {
      return undefined;
    }

    const timerId = setTimeout(() => {
      setNoticeState(null);
    }, NOTICE_DURATION_MS);

    return () => clearTimeout(timerId);
  }, [noticeState]);

  const pendingQueue = enabled
    ? pendingIncoming.filter((item) => {
        const expiresMs = Date.parse(item.expiresAt);
        return Number.isFinite(expiresMs) && expiresMs > nowMs;
      })
    : [];
  // Pin modal to the accepting invite: server emits room:state and invite:updated (ACCEPTED) before ack,
  // so without pinning the dialog would switch to the next queued invite while still in pending.
  const queue =
    enabled && acceptingInvite !== null
      ? [acceptingInvite, ...pendingQueue.filter((item) => item.id !== acceptingInvite.id)]
      : pendingQueue;
  const invite = queue[0] ?? null;
  const queueSize = queue.length;

  const errorMessageKey =
    invite !== null && errorState !== null && errorState.inviteId === invite.id ? errorState.messageKey : null;
  const noticeMessageKey = enabled && noticeState !== null ? noticeState.messageKey : null;

  const showNotice = (messageKey: MessageKey): void => {
    noticeIdRef.current += 1;
    setNoticeState({ id: noticeIdRef.current, messageKey });
  };

  async function accept(): Promise<void> {
    if (!enabled || invite === null || inFlightRef.current) {
      return;
    }

    const targetInvite = invite;
    const targetId = targetInvite.id;
    inFlightRef.current = true;
    setErrorState(null);
    setAcceptingInvite(targetInvite);

    try {
      const room = await acceptInviteById(targetId);
      removeIncomingBattleInvite(queryClient, targetId);
      if (enabledRef.current) {
        storeLobbyRoomView(room);
        onAccepted?.(room);
      }
    } catch (error) {
      // Server joins socket to room (room:state) before sending ack: if ack is lost on the network
      // after the room was already joined, treat it idempotently as success and open that room's lobby.
      const recoverableRoom = findRecoverableJoinedRoom(error, targetInvite.roomCode, getCurrentLobbyRoom());

      if (recoverableRoom !== null) {
        removeIncomingBattleInvite(queryClient, targetId);
        if (enabledRef.current) {
          storeLobbyRoomView(recoverableRoom);
          onAccepted?.(recoverableRoom);
        }
      } else if (isTerminalBattleInviteActionError(error)) {
        removeIncomingBattleInvite(queryClient, targetId);
        showNotice(getBattleInviteErrorMessage(error, 'accept'));
      } else {
        const messageKey = getBattleInviteErrorMessage(error, 'accept');
        const stillPending =
          queryClient.getQueryData<BattleInvitesCache>(BATTLE_INVITES_QUERY_KEY)?.incoming[targetId]?.status ===
          'PENDING';

        if (stillPending) {
          setErrorState({ inviteId: targetId, messageKey });
        } else {
          removeIncomingBattleInvite(queryClient, targetId);
          showNotice(messageKey);
        }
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

    const targetId = invite.id;
    inFlightRef.current = true;
    setErrorState(null);

    try {
      await declineInviteById(targetId);
    } catch (error) {
      if (isTerminalBattleInviteActionError(error)) {
        removeIncomingBattleInvite(queryClient, targetId);
        showNotice(getBattleInviteErrorMessage(error, 'decline'));
      } else {
        setErrorState({ inviteId: targetId, messageKey: getBattleInviteErrorMessage(error, 'decline') });
      }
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
    accept,
    decline,
  };
}
