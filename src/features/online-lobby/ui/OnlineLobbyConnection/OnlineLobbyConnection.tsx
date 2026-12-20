import type { FC } from 'react';

import { Alert, Badge, Button } from '@/shared/ui';

import type { LobbyConnectionStatus } from '../../model';

import './OnlineLobbyConnection.scss';

interface OnlineLobbyConnectionProps {
  connectionStatus: LobbyConnectionStatus;
  error: string | null;
  onRetry: () => void;
}

const STATUS_CONTENT: Record<LobbyConnectionStatus, { label: string; variant: 'win' | 'loss' | 'draw' }> = {
  connecting: { label: 'Подключаемся к серверу…', variant: 'draw' },
  online: { label: 'Сервер доступен', variant: 'win' },
  error: { label: 'Нет соединения с сервером', variant: 'loss' },
};

export const OnlineLobbyConnection: FC<OnlineLobbyConnectionProps> = ({ connectionStatus, error, onRetry }) => {
  const status = STATUS_CONTENT[connectionStatus];

  return (
    <div className="online-lobby-connection">
      <p className="online-lobby-connection__status" role="status">
        <Badge variant={status.variant}>{status.label}</Badge>
      </p>

      {error !== null && (
        <Alert variant="error" className="online-lobby-error">
          {error}
        </Alert>
      )}

      {connectionStatus === 'error' && (
        <Button primary className="online-lobby-connection__retry" onClick={onRetry}>
          Повторить подключение
        </Button>
      )}
    </div>
  );
};
