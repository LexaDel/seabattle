import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { useCountdown, useOpenModalIds } from '@/shared/lib';
import { Alert, VisuallyHidden } from '@/shared/ui';
import { useId } from 'react';

import { useIncomingBattleInvite } from '../../model';
import { IncomingBattleInviteModalView } from './IncomingBattleInviteModalView';

import './IncomingBattleInviteModal.scss';

export interface IncomingBattleInviteModalProps {
  onOpenOnlineLobby?: () => void;
}

export const IncomingBattleInviteModal: FC<IncomingBattleInviteModalProps> = ({ onOpenOnlineLobby }) => {
  const t = useTranslation();
  const { status, user } = useAuth();
  const isProtectedUser = status === 'authenticated' && user !== null && user.emailVerified;
  const {
    invite,
    queueSize,
    isAccepting,
    isDeclining,
    errorMessageKey,
    noticeMessageKey,
    noticeValues,
    accept,
    decline,
  } = useIncomingBattleInvite({
    enabled: isProtectedUser,
    onAccepted: onOpenOnlineLobby,
  });

  const selfModalId = useId();
  const openModalIds = useOpenModalIds();
  const hasOtherModalOpen = openModalIds.some((id) => id !== selfModalId);
  const visibleInvite = isProtectedUser && invite !== null && !hasOtherModalOpen ? invite : null;
  const remainingSeconds = useCountdown(visibleInvite?.expiresAt ?? null);

  if (!isProtectedUser) {
    return null;
  }

  const liveAnnouncement =
    invite === null
      ? ''
      : hasOtherModalOpen
        ? queueSize > 1
          ? t('friends.invite.incoming.deferredAnnouncementMultiple', {
              name: invite.initiator.displayName,
              count: queueSize,
            })
          : t('friends.invite.incoming.deferredAnnouncement', { name: invite.initiator.displayName })
        : queueSize > 1
          ? t('friends.invite.incoming.liveQueue', { name: invite.initiator.displayName, count: queueSize })
          : t('friends.invite.incoming.liveSingle', { name: invite.initiator.displayName });

  return (
    <>
      {visibleInvite !== null && (
        <IncomingBattleInviteModalView
          invite={visibleInvite}
          remainingSeconds={remainingSeconds}
          queueSize={queueSize}
          modalInstanceId={selfModalId}
          isAccepting={isAccepting}
          isDeclining={isDeclining}
          errorMessageKey={errorMessageKey}
          onAccept={accept}
          onDecline={decline}
        />
      )}

      <VisuallyHidden as="p" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </VisuallyHidden>

      {noticeMessageKey !== null && (
        <div className="incoming-battle-invite-notice">
          <Alert variant="warning" role="status" aria-atomic="true">
            {t(noticeMessageKey, noticeValues ?? undefined)}
          </Alert>
        </div>
      )}
    </>
  );
};
