import type { FC } from 'react';

import { Button, Panel, Typography } from '@/shared/ui';

import type { LobbyPendingAction } from '../../model';

import './OnlineLobbyRestorePanel.scss';

interface OnlineLobbyRestorePanelProps {
  restoreCode: string;
  isOnline: boolean;
  pendingAction: LobbyPendingAction;
  onReconnect: () => void;
  onDismiss: () => void;
}

export const OnlineLobbyRestorePanel: FC<OnlineLobbyRestorePanelProps> = ({
  restoreCode,
  isOnline,
  pendingAction,
  onReconnect,
  onDismiss,
}) => {
  const isBusy = pendingAction !== null;
  const isReconnecting = pendingAction === 'reconnect';

  return (
    <Panel className="online-lobby-restore" title="Восстановление комнаты">
      <Typography role="status">
        Найдена комната{' '}
        <Typography as="strong" variant="mono" weight="bold">
          {restoreCode}
        </Typography>
        . Восстановить игру?
      </Typography>
      <div className="online-lobby-restore-actions">
        <Button primary disabled={!isOnline || isBusy} aria-busy={isReconnecting} onClick={onReconnect}>
          {isReconnecting ? 'Восстанавливаем…' : 'Восстановить игру'}
        </Button>
        <Button size="small" disabled={isBusy} onClick={onDismiss}>
          Не сейчас
        </Button>
      </div>
    </Panel>
  );
};
