import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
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
  const t = useTranslation();
  const isBusy = pendingAction !== null;
  const isReconnecting = pendingAction === 'reconnect';

  return (
    <Panel className="online-lobby-restore" title={t('online.restore.title')}>
      <Typography role="status">
        {t('online.restore.foundPrefix')}{' '}
        <Typography as="strong" variant="mono" weight="bold">
          {restoreCode}
        </Typography>
        {t('online.restore.foundSuffix')}
      </Typography>
      <div className="online-lobby-restore-actions">
        <Button primary disabled={!isOnline || isBusy} aria-busy={isReconnecting} onClick={onReconnect}>
          {isReconnecting ? t('online.restore.pending') : t('online.restore.action')}
        </Button>
        <Button size="small" disabled={isBusy} onClick={onDismiss}>
          {t('online.restore.dismiss')}
        </Button>
      </div>
    </Panel>
  );
};
