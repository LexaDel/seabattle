import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useCountdown } from '@/shared/lib';

import { useIncomingBattleInvite } from '../../model';
import { IncomingBattleInviteModalView } from './IncomingBattleInviteModalView';

export interface IncomingBattleInviteModalProps {
  onOpenOnlineLobby?: () => void;
}

export const IncomingBattleInviteModal: FC<IncomingBattleInviteModalProps> = ({ onOpenOnlineLobby }) => {
  const { status, user } = useAuth();
  const isProtectedUser = status === 'authenticated' && user !== null && user.emailVerified;
  const { invite, isAccepting, isDeclining, errorMessageKey, accept, decline } = useIncomingBattleInvite({
    enabled: isProtectedUser,
    onAccepted: onOpenOnlineLobby,
  });
  const remainingSeconds = useCountdown(invite?.expiresAt ?? null);

  if (!isProtectedUser || invite === null) {
    return null;
  }

  return (
    <IncomingBattleInviteModalView
      invite={invite}
      remainingSeconds={remainingSeconds}
      isAccepting={isAccepting}
      isDeclining={isDeclining}
      errorMessageKey={errorMessageKey ?? undefined}
      onAccept={() => {
        void accept();
      }}
      onDecline={() => {
        void decline();
      }}
    />
  );
};
