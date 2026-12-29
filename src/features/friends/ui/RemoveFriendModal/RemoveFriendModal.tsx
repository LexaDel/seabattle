import type { MessageKey } from '@/shared/i18n';
import type { FC, ReactNode } from 'react';

import { useRichTranslation, useTranslation } from '@/shared/i18n';
import { Alert, Modal, ModalActions, ModalContent, ModalHeader } from '@/shared/ui';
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

const renderBoldName = (chunks: ReactNode) => <strong>{chunks}</strong>;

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
      <ModalHeader
        title={t('friends.remove.title')}
        id={titleId}
        hasCloseButton
        description={rich('friends.remove.description', {
          name: friend.displayName,
          b: renderBoldName,
        })}
        descriptionId={descriptionId}
      />

      {errorMessage !== null && (
        <ModalContent>
          <Alert variant="error">{t(errorMessage)}</Alert>
        </ModalContent>
      )}

      <ModalActions
        secondaryAction={{
          label: t('friends.remove.cancel'),
          onClick: handleClose,
          ariaDisabled: isPending,
          ref: cancelButtonRef,
        }}
        primaryAction={{
          label: isPending ? t('friends.remove.confirming') : t('friends.remove.confirm'),
          variant: 'danger',
          onClick: handleConfirm,
          ariaDisabled: isPending,
          busy: isPending,
        }}
      />
    </Modal>
  );
};
