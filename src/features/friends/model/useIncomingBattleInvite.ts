import type { MessageKey } from '@/shared/i18n';
import type { RoomView } from '@seabattle/game-protocol';

import { storeLobbyRoomView } from '@/features/online-lobby';
import { useRef, useState } from 'react';

import { useAcceptBattleInviteMutation, useDeclineBattleInviteMutation } from '../api';
import { getBattleInviteErrorMessage } from './battleInviteErrors';
import { useBattleInvitesCache } from './useBattleInvitesCache';

export interface UseIncomingBattleInviteOptions {
  enabled?: boolean;
  onAccepted?: (room: RoomView) => void;
}

export function useIncomingBattleInvite(options: UseIncomingBattleInviteOptions = {}) {
  const { enabled = true, onAccepted } = options;
  const cache = useBattleInvitesCache();
  const acceptMutation = useAcceptBattleInviteMutation();
  const declineMutation = useDeclineBattleInviteMutation();

  const [errorState, setErrorState] = useState<{ inviteId: string; messageKey: MessageKey } | null>(null);
  const inFlightRef = useRef(false);

  const invite = enabled
    ? (Object.values(cache.incoming)
        .filter((item) => item.status === 'PENDING')
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))[0] ?? null)
    : null;

  const isAccepting = acceptMutation.isPending;
  const isDeclining = declineMutation.isPending;
  const errorMessageKey =
    invite !== null && errorState !== null && errorState.inviteId === invite.id ? errorState.messageKey : null;

  async function accept(): Promise<void> {
    if (!enabled || invite === null || inFlightRef.current) {
      return;
    }

    const targetId = invite.id;
    inFlightRef.current = true;
    setErrorState(null);

    try {
      const room = await acceptMutation.mutateAsync(targetId);
      storeLobbyRoomView(room);
      onAccepted?.(room);
    } catch (error) {
      setErrorState({ inviteId: targetId, messageKey: getBattleInviteErrorMessage(error, 'accept') });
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
      await declineMutation.mutateAsync(targetId);
    } catch (error) {
      setErrorState({ inviteId: targetId, messageKey: getBattleInviteErrorMessage(error, 'decline') });
    } finally {
      inFlightRef.current = false;
    }
  }

  return {
    invite,
    isAccepting,
    isDeclining,
    errorMessageKey,
    accept,
    decline,
  };
}
