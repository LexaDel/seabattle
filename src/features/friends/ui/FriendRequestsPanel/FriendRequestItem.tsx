import type { MessageKey } from '@/shared/i18n';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Avatar, Button, Icon, Typography } from '@/shared/ui';
import { useState } from 'react';

import type { FriendRequestView } from '../../model';

import { useAcceptFriendRequestMutation, useDeclineFriendRequestMutation } from '../../api';
import { getFriendsErrorMessage } from '../../model';

export interface FriendRequestItemProps {
  request: FriendRequestView;
  onAnnounce: (message: string) => void;
}

export const FriendRequestItem: FC<FriendRequestItemProps> = ({ request, onAnnounce }) => {
  const t = useTranslation();
  const { mutateAsync: acceptRequest, isPending: isAccepting } = useAcceptFriendRequestMutation();
  const { mutateAsync: declineRequest, isPending: isDeclining } = useDeclineFriendRequestMutation();
  const [actionError, setActionError] = useState<MessageKey | null>(null);

  const isBusy = isAccepting || isDeclining;
  const senderName = request.sender.displayName;

  const handleAccept = async () => {
    if (isBusy) {
      return;
    }

    setActionError(null);
    try {
      await acceptRequest(request.id);
      onAnnounce(t('friends.requests.accepted', { name: senderName }));
    } catch (error) {
      setActionError(getFriendsErrorMessage(error));
    }
  };

  const handleDecline = async () => {
    if (isBusy) {
      return;
    }

    setActionError(null);
    try {
      await declineRequest(request.id);
      onAnnounce(t('friends.requests.declined', { name: senderName }));
    } catch (error) {
      setActionError(getFriendsErrorMessage(error));
    }
  };

  return (
    <li className="friend-requests__item" aria-busy={isBusy || undefined}>
      <div className="friend-requests__item-main">
        <Avatar size="sm" name={senderName} aria-hidden="true" />
        <Typography as="span" variant="body" weight="medium" className="friend-requests__name" title={senderName}>
          {senderName}
        </Typography>
      </div>

      <div className="friend-requests__actions">
        <Button
          size="small"
          primary
          className="friend-requests__action"
          icon={<Icon name="check" />}
          aria-label={t('friends.requests.accept')}
          aria-disabled={isBusy || undefined}
          onClick={() => {
            void handleAccept();
          }}
        >
          {t('friends.requests.accept')}
        </Button>
        <Button
          size="small"
          variant="secondary"
          className="friend-requests__action"
          icon={<Icon name="close" />}
          aria-label={t('friends.requests.decline')}
          aria-disabled={isBusy || undefined}
          onClick={() => {
            void handleDecline();
          }}
        >
          {t('friends.requests.decline')}
        </Button>
      </div>

      {actionError !== null && (
        <Alert variant="error" className="friend-requests__error">
          <Typography as="span" color="inherit">
            {t(actionError)}
          </Typography>
        </Alert>
      )}
    </li>
  );
};
