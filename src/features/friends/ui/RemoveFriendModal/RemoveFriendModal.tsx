import type { MessageKey } from '@/shared/i18n';
import type { FC, ReactNode } from 'react';

import { useRichTranslation, useTranslation } from '@/shared/i18n';
import { Alert, Button, Modal, Typography } from '@/shared/ui';
import { useId, useRef, useState } from 'react';

import type { FriendView } from '../../model';

import { useRemoveFriendMutation } from '../../api';
import { getFriendsErrorMessage } from '../../model';

import './RemoveFriendModal.scss';

export interface RemoveFriendModalProps {
  friend: FriendView;
  onClose: () => void;
  onRemoved?: (friend: FriendView) => void;
}

const renderBoldName = (chunks: ReactNode) => <strong className="remove-friend-modal__name">{chunks}</strong>;

export const RemoveFriendModal: FC<RemoveFriendModalProps> = ({ friend, onClose, onRemoved }) => {
  const t = useTranslation();
  const rich = useRichTranslation();
  const { mutateAsync, isPending } = useRemoveFriendMutation();
  const [errorMessage, setErrorMessage] = useState<MessageKey | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  const handleClose = () => {
    if (!isPending) {
      onClose();
    }
  };

  const handleConfirm = async () => {
    if (isPending) {
      return;
    }

    setErrorMessage(null);
    try {
      await mutateAsync(friend.userId);
      onRemoved?.(friend);
      onClose();
    } catch (error) {
      setErrorMessage(getFriendsErrorMessage(error));
    }
  };

  return (
    <Modal
      className="remove-friend-modal-backdrop"
      dialogClassName="remove-friend-modal"
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      onClose={handleClose}
      closeOnEscape={!isPending}
      closeOnBackdropClick={!isPending}
      showCloseButton
      closeButtonLabel={t('common.close')}
      initialFocusRef={cancelButtonRef}
    >
      <Typography as="h2" variant="h3" id={titleId} className="remove-friend-modal__title">
        {t('friends.remove.title')}
      </Typography>
      <Typography
        as="p"
        variant="body"
        color="secondary"
        id={descriptionId}
        className="remove-friend-modal__description"
      >
        {rich('friends.remove.description', {
          name: friend.displayName,
          b: renderBoldName,
        })}
      </Typography>

      {errorMessage !== null && (
        <Alert variant="error" className="remove-friend-modal__error">
          {t(errorMessage)}
        </Alert>
      )}

      <div className="remove-friend-modal__actions">
        <Button
          ref={cancelButtonRef}
          variant="secondary"
          type="button"
          aria-disabled={isPending || undefined}
          onClick={handleClose}
        >
          {t('friends.remove.cancel')}
        </Button>
        <Button
          variant="danger"
          type="button"
          className="remove-friend-modal__confirm"
          aria-disabled={isPending || undefined}
          aria-busy={isPending || undefined}
          onClick={() => {
            void handleConfirm();
          }}
        >
          {isPending ? t('friends.remove.confirming') : t('friends.remove.confirm')}
        </Button>
      </div>
    </Modal>
  );
};
