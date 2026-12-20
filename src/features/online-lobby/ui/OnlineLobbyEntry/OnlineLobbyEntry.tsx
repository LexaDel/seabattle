import type { FC, FormEvent } from 'react';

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
  const isBusy = pendingAction !== null;
  const disabled = !isOnline || isBusy;
  const isCreating = pendingAction === 'create';
  const isJoining = pendingAction === 'join';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onJoinRoom();
  };

  return (
    <div className="online-lobby-entry">
      <Panel title="Создать комнату" className="online-lobby-panel">
        <Typography className="online-lobby-panel__text" color="secondary">
          Получите код и отправьте его сопернику.
        </Typography>
        <Button primary block disabled={disabled} aria-busy={isCreating} onClick={onCreateRoom}>
          {isCreating ? 'Создаём…' : 'Создать комнату'}
        </Button>
      </Panel>

      <Panel title="Войти по коду" className="online-lobby-panel">
        <form className="online-lobby-join-form" onSubmit={handleSubmit}>
          <Input
            variant="code"
            label="Код комнаты"
            value={roomCode}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(event) => onRoomCodeChange(event.target.value)}
          />
          <Button primary block type="submit" disabled={disabled} aria-busy={isJoining}>
            {isJoining ? 'Входим…' : 'Войти по коду'}
          </Button>
        </form>
      </Panel>
    </div>
  );
};
