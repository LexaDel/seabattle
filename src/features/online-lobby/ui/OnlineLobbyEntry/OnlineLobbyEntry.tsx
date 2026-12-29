import type { ChangeEvent, FC, FormEvent } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Input, Panel, Typography } from '@/shared/ui';

import type { LobbyPendingAction } from '../../model';

import './OnlineLobbyEntry.scss';

interface OnlineLobbyEntryProps {
  isOnline: boolean;
  pendingAction: LobbyPendingAction;
  roomCode: string;
  onRoomCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
}

export const OnlineLobbyEntry: FC<OnlineLobbyEntryProps> = ({
  isOnline,
  pendingAction,
  roomCode,
  onRoomCodeChange,
  onCreateRoom,
  onJoinRoom,
}) => {
  const t = useTranslation();
  const isBusy = pendingAction !== null;
  const disabled = !isOnline || isBusy;
  const isCreating = pendingAction === 'create';
  const isJoining = pendingAction === 'join';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onJoinRoom();
  };

  const handleRoomCodeChange = (event: ChangeEvent<HTMLInputElement>) => {
    onRoomCodeChange(event.target.value);
  };

  return (
    <div className="online-lobby-entry">
      <Panel title={t('online.create.title')} className="online-lobby-panel">
        <Typography className="online-lobby-panel__text" color="secondary">
          {t('online.create.description')}
        </Typography>
        <Button primary block disabled={disabled} aria-busy={isCreating} onClick={onCreateRoom}>
          {isCreating ? t('online.create.pending') : t('online.create.action')}
        </Button>
      </Panel>

      <Panel title={t('online.join.title')} className="online-lobby-panel">
        <form className="online-lobby-join-form" onSubmit={handleSubmit}>
          <Input
            variant="code"
            label={t('online.join.codeLabel')}
            value={roomCode}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            onChange={handleRoomCodeChange}
          />
          <Button primary block type="submit" disabled={disabled} aria-busy={isJoining}>
            {isJoining ? t('online.join.pending') : t('online.join.action')}
          </Button>
        </form>
      </Panel>
    </div>
  );
};
