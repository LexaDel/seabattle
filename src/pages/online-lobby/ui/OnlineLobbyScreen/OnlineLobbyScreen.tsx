import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { OnlineGame } from '@/features/online-game';
import { OnlineLobbyView, OnlinePlacementScreen, useOnlineLobby } from '@/features/online-lobby';
import { useTranslation } from '@/shared/i18n';
import { useCountdown } from '@/shared/lib';
import { Button, CountdownTimer } from '@/shared/ui';
import { HandoffScreen } from '@/widgets/handoff';
import { useState } from 'react';

interface OnlineLobbyScreenProps {
  onBack: () => void;
}

export const OnlineLobbyScreen: FC<OnlineLobbyScreenProps> = ({ onBack }) => {
  const t = useTranslation();
  const {
    connectionStatus,
    room,
    gameView,
    restoreCode,
    error,
    pendingAction,
    currentUserId,
    createRoom,
    joinRoom,
    setReady,
    startRoom,
    leaveRoom,
    surrenderRoom,
    takeShot,
    submitPlacement,
    reconnectRoom,
    dismissRestore,
    retryConnection,
  } = useOnlineLobby();
  const [roomCode, setRoomCode] = useState('');
  const placementDeadline = room?.placement?.deadline ?? null;
  const placementRemainingSeconds = useCountdown(placementDeadline);

  const isOnline = connectionStatus === 'online';

  const handleJoin = () => {
    void joinRoom(roomCode).then((joined) => {
      if (joined) {
        setRoomCode('');
      }
    });
  };

  const handleLeave = async () => {
    if (room !== null) {
      await (room.status === 'IN_PROGRESS' ? surrenderRoom() : leaveRoom());
    }

    onBack();
  };

  const handleLeaveClick = () => {
    void handleLeave();
  };

  const handlePlacementReady = (placement: PreparedPlacement) => {
    void submitPlacement(placement);
  };

  const handleRoomCodeChange = (value: string) => {
    setRoomCode(value.toUpperCase());
  };

  const handleReadyToggle = (ready: boolean) => {
    void setReady(ready);
  };

  if (room !== null && room.status !== 'PENDING' && gameView !== null) {
    const canShoot =
      isOnline &&
      pendingAction === null &&
      gameView.game.status === 'IN_PROGRESS' &&
      gameView.game.currentTurnUserId === currentUserId &&
      gameView.game.pausedUserId === null;

    return (
      <OnlineGame
        view={gameView}
        currentUserId={currentUserId}
        onShot={canShoot ? takeShot : undefined}
        onBack={handleLeaveClick}
        backPending={pendingAction === 'leave'}
      />
    );
  }

  if (room?.placement) {
    const isPlacementPending = pendingAction === 'placement';
    const isPlacementConfirmed = room.placement.readyPlayerIds.includes(currentUserId);

    if (isPlacementConfirmed && !isPlacementPending) {
      const opponent = room.players.find((player) => player.id !== currentUserId);
      const isOpponentReady = opponent ? room.placement.readyPlayerIds.includes(opponent.id) : false;

      return (
        <HandoffScreen
          title={t('online.placement.readyTitle')}
          description={t('online.placement.readyDescription')}
          progressItems={[
            { label: t('online.placement.youReady'), done: true },
            {
              label: isOpponentReady ? t('online.placement.opponentReady') : t('online.placement.opponentPlacing'),
              done: isOpponentReady,
            },
          ]}
          timer={
            <CountdownTimer
              label={t('online.placement.timerLabel')}
              remainingSeconds={placementRemainingSeconds}
              status={placementRemainingSeconds === 0 ? t('online.placement.timeout') : null}
            />
          }
          secondaryAction={
            <Button variant="secondary" onClick={handleLeaveClick}>
              {t('online.room.leave')}
            </Button>
          }
        />
      );
    }

    return (
      <OnlinePlacementScreen
        players={room.players}
        currentUserId={currentUserId}
        isOnline={isOnline}
        isSubmitting={isPlacementPending}
        error={error}
        placementDeadline={room.placement.deadline}
        onReady={handlePlacementReady}
      />
    );
  }

  return (
    <OnlineLobbyView
      connectionStatus={connectionStatus}
      room={room}
      restoreCode={restoreCode}
      error={error}
      pendingAction={pendingAction}
      currentUserId={currentUserId}
      roomCode={roomCode}
      onRoomCodeChange={handleRoomCodeChange}
      onCreateRoom={createRoom}
      onJoinRoom={handleJoin}
      onReadyToggle={handleReadyToggle}
      onStartRoom={startRoom}
      onLeaveRoom={handleLeaveClick}
      onReconnectRoom={reconnectRoom}
      onDismissRestore={dismissRestore}
      onRetryConnection={retryConnection}
    />
  );
};
