import type { MessageKey } from '@/shared/i18n';
import type { ChangeEvent, FC, FormEvent } from 'react';

import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { Alert, Input, Modal, ModalActions, ModalContent, ModalHeader } from '@/shared/ui';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';

import type { FriendsOverview } from '../../model';

import { useSendFriendRequestMutation } from '../../api';
import { FRIENDS_QUERY_KEY, getFriendsErrorMessage } from '../../model';

import './AddFriendModal.scss';

const MAX_DISPLAY_NAME_LENGTH = 30;

export interface AddFriendModalProps {
  onClose: () => void;
}

export const AddFriendModal: FC<AddFriendModalProps> = ({ onClose }) => {
  const t = useTranslation();
  const queryClient = useQueryClient();
  const { mutateAsync, isPending } = useSendFriendRequestMutation();
  const [displayName, setDisplayName] = useState('');
  const [fieldError, setFieldError] = useState<MessageKey | null>(null);
  const [actionError, setActionError] = useState<MessageKey | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isPending) {
      return;
    }

    const trimmedName = displayName.trim();
    if (trimmedName.length === 0 || trimmedName.length > MAX_DISPLAY_NAME_LENGTH) {
      setFieldError('friends.add.nameInvalid');
      setActionError(null);
      setSuccessMessage(null);
      inputRef.current?.focus();
      return;
    }

    const knownOutgoingIds = new Set(
      (queryClient.getQueryData<FriendsOverview>(FRIENDS_QUERY_KEY)?.outgoing ?? []).map((request) => request.id),
    );

    setFieldError(null);
    setActionError(null);
    setSuccessMessage(null);

    try {
      const { request } = await mutateAsync({ displayName: trimmedName });

      if (request.status === 'ACCEPTED') {
        setSuccessMessage(t('friends.add.mutualFriends', { name: request.receiver.displayName }));
      } else if (knownOutgoingIds.has(request.id)) {
        setSuccessMessage(t('friends.add.alreadySent'));
      } else {
        setSuccessMessage(t('friends.add.sent', { name: request.receiver.displayName }));
      }

      setDisplayName('');
    } catch (error) {
      if (error instanceof ApiError && (error.code === ERROR_CODES.USER_NOT_FOUND || error.status === 404)) {
        setFieldError('friends.error.userNotFound');
        inputRef.current?.focus();
      } else {
        setActionError(getFriendsErrorMessage(error));
      }
    }
  };

  const handleDisplayNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setDisplayName(event.target.value);
    if (fieldError !== null) {
      setFieldError(null);
    }
  };

  return (
    <Modal
      className="add-friend-modal-backdrop"
      dialogClassName="add-friend-modal"
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      onClose={onClose}
      showCloseButton
      closeButtonLabel={t('common.close')}
      initialFocusRef={inputRef}
    >
      <ModalHeader
        title={t('friends.add.title')}
        id={titleId}
        hasCloseButton
        description={t('friends.add.description')}
        descriptionId={descriptionId}
        descriptionVariant="small"
      />

      <form aria-busy={isPending || undefined} noValidate onSubmit={handleSubmit}>
        <ModalContent>
          <Input
            ref={inputRef}
            name="displayName"
            label={t('friends.add.fieldLabel')}
            hint={t('friends.add.fieldHint')}
            value={displayName}
            autoComplete="off"
            readOnly={isPending}
            error={fieldError !== null ? t(fieldError) : undefined}
            onChange={handleDisplayNameChange}
          />

          {actionError !== null && <Alert variant="error">{t(actionError)}</Alert>}

          {successMessage !== null && <Alert variant="success">{successMessage}</Alert>}
        </ModalContent>

        <ModalActions
          secondaryAction={{
            label: t('common.close'),
            onClick: onClose,
          }}
          primaryAction={{
            label: isPending ? t('friends.add.submitting') : t('friends.add.submit'),
            type: 'submit',
            ariaDisabled: isPending,
            busy: isPending,
          }}
        />
      </form>
    </Modal>
  );
};
