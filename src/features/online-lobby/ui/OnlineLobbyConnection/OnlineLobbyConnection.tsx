import type { MessageKey } from '@/shared/i18n';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Badge, Button } from '@/shared/ui';

import type { LobbyConnectionStatus } from '../../model';

import './OnlineLobbyConnection.scss';

interface OnlineLobbyConnectionProps {
  connectionStatus: LobbyConnectionStatus;
  error: MessageKey | null;
  onRetry: () => void;
}

export const OnlineLobbyConnection: FC<OnlineLobbyConnectionProps> = ({ connectionStatus, error, onRetry }) => {
  const t = useTranslation();
  const statusContent: Record<LobbyConnectionStatus, { label: string; variant: 'win' | 'loss' | 'draw' }> = {
    connecting: { label: t('online.connection.connecting'), variant: 'draw' },
    online: { label: t('online.connection.online'), variant: 'win' },
    error: { label: t('online.connection.error'), variant: 'loss' },
  };
  const status = statusContent[connectionStatus];

  return (
    <div className="online-lobby-connection">
      <p className="online-lobby-connection__status" role="status">
        <Badge variant={status.variant}>{status.label}</Badge>
      </p>

      {error !== null && (
        <Alert variant="error" className="online-lobby-error">
          {t(error)}
        </Alert>
      )}

      {connectionStatus === 'error' && (
        <Button primary className="online-lobby-connection__retry" onClick={onRetry}>
          {t('online.connection.retry')}
        </Button>
      )}
    </div>
  );
};
