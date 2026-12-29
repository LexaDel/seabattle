import type { MessageKey } from '@/shared/i18n';
import type { RoomView } from '@seabattle/game-protocol';

import { storeLobbyRoomView } from '@/features/online-lobby';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { useAcceptBattleInviteMutation, useDeclineBattleInviteMutation } from '../api';
import { getBattleInviteErrorMessage } from './battleInviteErrors';
import { removeIncomingBattleInvite } from './battleInvitesCache';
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
  const noticeIdRef = useRef(0);
  const inFlightRef = useRef(false);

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

  const queue = enabled
    ? pendingIncoming.filter((item) => {
        const expiresMs = Date.parse(item.expiresAt);
        return Number.isFinite(expiresMs) && expiresMs > nowMs;
      })
    : [];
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

    const targetId = invite.id;
    inFlightRef.current = true;
    setErrorState(null);

    try {
      const room = await acceptInviteById(targetId);
      storeLobbyRoomView(room);
      onAccepted?.(room);
    } catch (error) {
      if (isTerminalBattleInviteActionError(error)) {
        removeIncomingBattleInvite(queryClient, targetId);
        showNotice(getBattleInviteErrorMessage(error, 'accept'));
      } else {
        setErrorState({ inviteId: targetId, messageKey: getBattleInviteErrorMessage(error, 'accept') });
      }
    } finally {
      inFlightRef.current = false;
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
