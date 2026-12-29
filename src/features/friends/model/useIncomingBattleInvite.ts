import type { MessageKey } from '@/shared/i18n';
import type { RoomView } from '@seabattle/game-protocol';

import { storeLobbyRoomView } from '@/features/online-lobby';
import { useCallback, useRef, useState } from 'react';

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
  const { mutateAsync: acceptInviteById, isPending: isAccepting } = useAcceptBattleInviteMutation();
  const { mutateAsync: declineInviteById, isPending: isDeclining } = useDeclineBattleInviteMutation();

  const [errorState, setErrorState] = useState<{ inviteId: string; messageKey: MessageKey } | null>(null);
  const inFlightRef = useRef(false);

  const invite = enabled
    ? (Object.values(cache.incoming)
        .filter((item) => item.status === 'PENDING')
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))[0] ?? null)
    : null;

  const errorMessageKey =
    invite !== null && errorState !== null && errorState.inviteId === invite.id ? errorState.messageKey : null;

  const accept = useCallback(async (): Promise<void> => {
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
      setErrorState({ inviteId: targetId, messageKey: getBattleInviteErrorMessage(error, 'accept') });
    } finally {
      inFlightRef.current = false;
    }
  }, [enabled, invite, acceptInviteById, onAccepted]);

  const decline = useCallback(async (): Promise<void> => {
    if (!enabled || invite === null || inFlightRef.current) {
      return;
    }

    const targetId = invite.id;
    inFlightRef.current = true;
    setErrorState(null);

    try {
      await declineInviteById(targetId);
    } catch (error) {
      setErrorState({ inviteId: targetId, messageKey: getBattleInviteErrorMessage(error, 'decline') });
    } finally {
      inFlightRef.current = false;
    }
  }, [enabled, invite, declineInviteById]);

  return {
    invite,
    isAccepting,
    isDeclining,
    errorMessageKey,
    accept,
    decline,
  };
}
