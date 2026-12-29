import type { MessageKey } from '@/shared/i18n';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Typography } from '@/shared/ui';

import './FriendInviteErrorAlert.scss';

export interface FriendInviteErrorAlertProps {
  messageKey: MessageKey;
  onRetry: () => void;
}

export const FriendInviteErrorAlert: FC<FriendInviteErrorAlertProps> = ({ messageKey, onRetry }) => {
  const t = useTranslation();

  return (
    <Alert variant="error" className="friends-list__invite-error">
      <Typography as="span" color="inherit">
        {t(messageKey)}
      </Typography>
      <Button size="small" variant="secondary" onClick={onRetry}>
        {t('friends.retry')}
      </Button>
    </Alert>
  );
};
