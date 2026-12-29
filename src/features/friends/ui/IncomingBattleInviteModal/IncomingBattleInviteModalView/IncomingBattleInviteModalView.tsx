import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC, ReactNode } from 'react';

import { useRichTranslation, useTranslation } from '@/shared/i18n';
import { formatCountdown } from '@/shared/lib';
import { Alert, Modal, ModalActions, ModalContent, ModalHeader, Typography } from '@/shared/ui';
import { useEffect, useId, useRef } from 'react';

import './IncomingBattleInviteModalView.scss';

export interface IncomingBattleInviteModalViewProps {
  invite: BattleInviteView;
  remainingSeconds: number;
  isAccepting: boolean;
  isDeclining: boolean;
  queueSize?: number;
  modalInstanceId?: string;
  errorMessageKey?: MessageKey | null;
  onAccept: () => void;
  onDecline: () => void;
}

const renderBoldName = (chunks: ReactNode) => <strong>{chunks}</strong>;

export const IncomingBattleInviteModalView: FC<IncomingBattleInviteModalViewProps> = ({
  invite,
  remainingSeconds,
  isAccepting,
  isDeclining,
  queueSize = 1,
  modalInstanceId,
  errorMessageKey = null,
  onAccept,
  onDecline,
}) => {
  const t = useTranslation();
  const rich = useRichTranslation();
  const titleId = useId();
  const descriptionId = useId();
  const acceptButtonRef = useRef<HTMLButtonElement>(null);
  const isBusy = isAccepting || isDeclining;
  const wasBusyRef = useRef(false);

  // Browsers drop focus to body when the focused button becomes disabled during ack.
  // Once the action finishes and the modal is still open, bring keyboard focus back into the dialog.
  useEffect(() => {
    if (isBusy) {
      wasBusyRef.current = true;
      return;
    }

    if (!wasBusyRef.current) {
      return;
    }
    wasBusyRef.current = false;

    const acceptButton = acceptButtonRef.current;
    const dialog = acceptButton?.closest('[role="dialog"]') ?? null;
    const activeElement = document.activeElement;

    if (acceptButton !== null && dialog !== null && (!dialog.contains(activeElement) || activeElement === dialog)) {
      acceptButton.focus();
    }
  }, [isBusy]);

  return (
    <Modal
      className="incoming-battle-invite-modal-backdrop"
      dialogClassName="incoming-battle-invite-modal"
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      showCloseButton={false}
      initialFocusRef={acceptButtonRef}
      instanceId={modalInstanceId}
    >
      <ModalHeader
        title={t('friends.invite.incoming.title')}
        id={titleId}
        description={rich('friends.invite.incoming.description', {
          name: invite.initiator.displayName,
          b: renderBoldName,
        })}
        descriptionId={descriptionId}
      />

      <ModalContent>
        {queueSize > 1 && (
          <Typography variant="caption" color="secondary">
            {t('friends.invite.incoming.queuePosition', { current: 1, total: queueSize })}
          </Typography>
        )}
        <Typography variant="caption" color="muted">
          {t('friends.invite.incoming.expiresIn', { time: formatCountdown(remainingSeconds) })}
        </Typography>
        {isAccepting && (
          <Typography variant="small" color="secondary" role="status">
            {t('friends.invite.incoming.acceptingStatus')}
          </Typography>
        )}
        {errorMessageKey !== null && <Alert variant="error">{t(errorMessageKey)}</Alert>}
      </ModalContent>

      <ModalActions
        stackOnMobile
        secondaryAction={{
          label: isDeclining ? t('friends.invite.incoming.declining') : t('friends.invite.incoming.decline'),
          onClick: onDecline,
          disabled: isBusy,
          busy: isDeclining,
        }}
        primaryAction={{
          label: isAccepting ? t('friends.invite.incoming.accepting') : t('friends.invite.incoming.accept'),
          onClick: onAccept,
          disabled: isBusy,
          busy: isAccepting,
          ref: acceptButtonRef,
        }}
      />
    </Modal>
  );
};
