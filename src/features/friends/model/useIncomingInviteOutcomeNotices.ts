import type { MessageKey, MessageValues } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';

import { useSocketEvent } from '@/shared/api';
import { battleInviteEventPayloadSchema, INVITE_EVENTS } from '@seabattle/game-protocol';
import { useCallback, useEffect, useRef } from 'react';

type OutcomeKind = 'declined' | 'cancelled' | 'expired';

const OUTCOME_MESSAGE_KEYS: Record<OutcomeKind, MessageKey> = {
  declined: 'friends.invite.incoming.outcome.declined',
  cancelled: 'friends.invite.incoming.outcome.cancelled',
  expired: 'friends.invite.incoming.outcome.expired',
};

export interface UseIncomingInviteOutcomeNoticesOptions {
  enabled: boolean;
  incoming: Record<string, BattleInviteView>;
  nowMs: number;
  showNotice: (messageKey: MessageKey, values?: MessageValues) => void;
}

export function useIncomingInviteOutcomeNotices(options: UseIncomingInviteOutcomeNoticesOptions) {
  const { enabled, incoming, nowMs, showNotice } = options;
  const seenRef = useRef(new Map<string, { displayName: string; expiresMs: number }>());
  const settledIdsRef = useRef(new Set<string>());

  const publishOnce = useCallback(
    (kind: OutcomeKind, inviteId: string, displayName: string): void => {
      if (settledIdsRef.current.has(inviteId)) {
        return;
      }

      settledIdsRef.current.add(inviteId);
      showNotice(OUTCOME_MESSAGE_KEYS[kind], { name: displayName });
    },
    [showNotice],
  );

  const reportAccepted = useCallback((inviteId: string): void => {
    settledIdsRef.current.add(inviteId);
    seenRef.current.delete(inviteId);
  }, []);

  const reportDeclined = useCallback(
    (inviteId: string, displayName: string): void => {
      seenRef.current.delete(inviteId);
      publishOnce('declined', inviteId, displayName);
    },
    [publishOnce],
  );

  // Local TTL expiry: invite is filtered out of visible queue before authoritative server EXPIRED push arrives.
  useEffect(() => {
    if (!enabled) {
      return;
    }

    for (const invite of Object.values(incoming)) {
      if (invite.status === 'PENDING') {
        seenRef.current.set(invite.id, {
          displayName: invite.initiator.displayName,
          expiresMs: Date.parse(invite.expiresAt),
        });
      }
    }

    for (const [id, info] of seenRef.current) {
      if (incoming[id] === undefined) {
        // Removal from cache is handled by socket push / ack outcome, never duplicated by local TTL effect.
        seenRef.current.delete(id);
        continue;
      }

      if (!settledIdsRef.current.has(id) && Number.isFinite(info.expiresMs) && info.expiresMs <= nowMs) {
        publishOnce('expired', id, info.displayName);
      }
    }
  }, [enabled, incoming, nowMs, publishOnce]);

  useSocketEvent(INVITE_EVENTS.UPDATED, (payload: unknown) => {
    if (!enabled) {
      return;
    }

    const parsed = battleInviteEventPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return;
    }

    const updated = parsed.data.invite;
    const seen = seenRef.current.get(updated.id);
    if (updated.status === 'PENDING' || seen === undefined) {
      return;
    }

    seenRef.current.delete(updated.id);

    if (updated.status === 'ACCEPTED') {
      reportAccepted(updated.id);
      return;
    }

    if (updated.status === 'CANCELLED') {
      publishOnce('cancelled', updated.id, seen.displayName);
    } else if (updated.status === 'EXPIRED') {
      publishOnce('expired', updated.id, seen.displayName);
    } else {
      publishOnce('declined', updated.id, seen.displayName);
    }
  });

  return { reportAccepted, reportDeclined };
}
