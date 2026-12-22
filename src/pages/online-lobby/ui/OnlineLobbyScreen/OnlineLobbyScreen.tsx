import type { FC } from 'react';

import { OnlineGame } from '@/features/online-game';
import { OnlineLobbyView, useOnlineLobby } from '@/features/online-lobby';
import { useState } from 'react';

interface OnlineLobbyScreenProps {
  onBack: () => void;
}

export const OnlineLobbyScreen: FC<OnlineLobbyScreenProps> = ({ onBack }) => {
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
    reconnectRoom,
    dismissRestore,
    retryConnection,
  } = useOnlineLobby();
  const [roomCode, setRoomCode] = useState('');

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
        onBack={() => void handleLeave()}
        backPending={pendingAction === 'leave'}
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
      onRoomCodeChange={(value) => setRoomCode(value.toUpperCase())}
      onCreateRoom={() => void createRoom()}
      onJoinRoom={handleJoin}
      onReadyToggle={(ready) => void setReady(ready)}
      onStartRoom={() => void startRoom()}
      onLeaveRoom={() => void handleLeave()}
      onReconnectRoom={() => void reconnectRoom()}
      onDismissRestore={dismissRestore}
      onRetryConnection={retryConnection}
    />
  );
};
