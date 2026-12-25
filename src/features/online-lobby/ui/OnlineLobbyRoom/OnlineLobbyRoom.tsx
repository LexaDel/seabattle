import type { RoomView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Panel, Typography } from '@/shared/ui';

import type { LobbyPendingAction } from '../../model';

import { OnlineLobbyPlayers } from '../OnlineLobbyPlayers';

import './OnlineLobbyRoom.scss';

interface OnlineLobbyRoomProps {
  room: RoomView;
  currentUserId: string;
  isOnline: boolean;
  pendingAction: LobbyPendingAction;
  onReadyToggle: (ready: boolean) => void;
  onStartRoom: () => void;
  onLeaveRoom: () => void;
}

export const OnlineLobbyRoom: FC<OnlineLobbyRoomProps> = ({
  room,
  currentUserId,
  isOnline,
  pendingAction,
  onReadyToggle,
  onStartRoom,
  onLeaveRoom,
}) => {
  const t = useTranslation();
  const isBusy = pendingAction !== null;
  const disabled = !isOnline || isBusy;
  const isHost = room.players[0]?.id === currentUserId;
  const currentPlayer = room.players.find((player) => player.id === currentUserId);
  const allPlayersReady = room.players.length === 2 && room.players.every((player) => player.ready);
  const isReadyPending = pendingAction === 'ready';
  const isStartPending = pendingAction === 'start';
  const isLeavePending = pendingAction === 'leave';

  const waitingText =
    room.players.length < 2
      ? t('online.room.waitingOpponent')
      : allPlayersReady
        ? t('online.room.allReady')
        : t('online.room.confirmReady');

  return (
    <Panel className="online-lobby-room" title={t('online.room.title')}>
      <div className="online-lobby-room__info">
        <Typography color="secondary">
          {t('online.room.code')}{' '}
          <Typography as="strong" variant="code">
            {room.roomCode}
          </Typography>
        </Typography>
        <Typography color="secondary" role="status">
          {waitingText}
        </Typography>
      </div>

      <OnlineLobbyPlayers players={room.players} />

      {room.status === 'PENDING' ? (
        <div className="online-lobby-room-actions">
          <Button
            primary
            disabled={disabled}
            aria-busy={isReadyPending}
            onClick={() => onReadyToggle(currentPlayer?.ready !== true)}
          >
            {isReadyPending
              ? t('online.room.readyPending')
              : currentPlayer?.ready === true
                ? t('online.room.unready')
                : t('online.room.ready')}
          </Button>
          {isHost && (
            <Button primary disabled={disabled || !allPlayersReady} aria-busy={isStartPending} onClick={onStartRoom}>
              {isStartPending ? t('online.room.startPending') : t('online.room.start')}
            </Button>
          )}
        </div>
      ) : (
        <Typography color="secondary" role="status">
          {t('online.room.started')}
        </Typography>
      )}

      <Button
        size="small"
        className="online-lobby-leave"
        disabled={disabled}
        aria-busy={isLeavePending}
        onClick={onLeaveRoom}
      >
        {isLeavePending ? t('online.room.leavePending') : t('online.room.leave')}
      </Button>
    </Panel>
  );
};
