import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC, ReactNode } from 'react';

import { useRichTranslation, useTranslation } from '@/shared/i18n';
import { formatCountdown } from '@/shared/lib';
import { Alert, Button, Modal, Typography } from '@/shared/ui';
import { useId, useRef } from 'react';

import './IncomingBattleInviteModalView.scss';

export interface IncomingBattleInviteModalViewProps {
  invite: BattleInviteView;
  remainingSeconds: number;
  isAccepting: boolean;
  isDeclining: boolean;
  errorMessageKey?: MessageKey;
  onAccept: () => void;
  onDecline: () => void;
}

const renderBoldName = (chunks: ReactNode) => <strong className="incoming-battle-invite-modal__name">{chunks}</strong>;

export const IncomingBattleInviteModalView: FC<IncomingBattleInviteModalViewProps> = ({
  invite,
  remainingSeconds,
  isAccepting,
  isDeclining,
  errorMessageKey,
  onAccept,
  onDecline,
}) => {
  const t = useTranslation();
  const rich = useRichTranslation();
  const titleId = useId();
  const descriptionId = useId();
  const acceptButtonRef = useRef<HTMLButtonElement>(null);
  const isBusy = isAccepting || isDeclining;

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
    >
      <Typography as="h2" variant="h3" id={titleId} className="incoming-battle-invite-modal__title">
        {t('friends.invite.incoming.title')}
      </Typography>
      <Typography
        as="p"
        variant="body"
        color="secondary"
        id={descriptionId}
        className="incoming-battle-invite-modal__description"
      >
        {rich('friends.invite.incoming.description', {
          name: invite.initiator.displayName,
          b: renderBoldName,
        })}
      </Typography>
      <Typography as="p" variant="caption" color="muted" className="incoming-battle-invite-modal__timer">
        {t('friends.invite.incoming.expiresIn', { time: formatCountdown(remainingSeconds) })}
      </Typography>

      {errorMessageKey !== undefined && (
        <Alert variant="error" className="incoming-battle-invite-modal__error">
          {t(errorMessageKey)}
        </Alert>
      )}

      <div className="incoming-battle-invite-modal__actions">
        <Button
          variant="primary"
          type="button"
          ref={acceptButtonRef}
          className="incoming-battle-invite-modal__accept"
          disabled={isBusy}
          aria-busy={isAccepting || undefined}
          onClick={onAccept}
        >
          {isAccepting ? t('friends.invite.incoming.accepting') : t('friends.invite.incoming.accept')}
        </Button>
        <Button
          variant="secondary"
          type="button"
          className="incoming-battle-invite-modal__decline"
          disabled={isBusy}
          aria-busy={isDeclining || undefined}
          onClick={onDecline}
        >
          {isDeclining ? t('friends.invite.incoming.declining') : t('friends.invite.incoming.decline')}
        </Button>
      </div>
    </Modal>
  );
};
