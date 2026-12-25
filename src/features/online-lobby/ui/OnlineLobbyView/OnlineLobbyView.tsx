import type { MessageKey } from '@/shared/i18n';
import type { RoomView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { PageHeader } from '@/shared/ui';

import type { LobbyConnectionStatus, LobbyPendingAction } from '../../model';

import { OnlineLobbyConnection } from '../OnlineLobbyConnection';
import { OnlineLobbyEntry } from '../OnlineLobbyEntry';
import { OnlineLobbyRestorePanel } from '../OnlineLobbyRestorePanel';
import { OnlineLobbyRoom } from '../OnlineLobbyRoom';

import './OnlineLobbyView.scss';

export interface OnlineLobbyViewProps {
  connectionStatus: LobbyConnectionStatus;
  room: RoomView | null;
  restoreCode: string | null;
  error: MessageKey | null;
  pendingAction: LobbyPendingAction;
  currentUserId: string;
  roomCode: string;
  onRoomCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onReadyToggle: (ready: boolean) => void;
  onStartRoom: () => void;
  onLeaveRoom: () => void;
  onReconnectRoom: () => void;
  onDismissRestore: () => void;
  onRetryConnection: () => void;
}

export const OnlineLobbyView: FC<OnlineLobbyViewProps> = ({
  connectionStatus,
  room,
  restoreCode,
  error,
  pendingAction,
  currentUserId,
  roomCode,
  onRoomCodeChange,
  onCreateRoom,
  onJoinRoom,
  onReadyToggle,
  onStartRoom,
  onLeaveRoom,
  onReconnectRoom,
  onDismissRestore,
  onRetryConnection,
}) => {
  const t = useTranslation();
  const isOnline = connectionStatus === 'online';

  return (
    <div className="online-lobby">
      <PageHeader title={t('online.title')} subtitle={t('online.subtitle')} />

      <OnlineLobbyConnection connectionStatus={connectionStatus} error={error} onRetry={onRetryConnection} />

      {room === null && restoreCode !== null && (
        <OnlineLobbyRestorePanel
          restoreCode={restoreCode}
          isOnline={isOnline}
          pendingAction={pendingAction}
          onReconnect={onReconnectRoom}
          onDismiss={onDismissRestore}
        />
      )}

      {room === null ? (
        <OnlineLobbyEntry
          isOnline={isOnline}
          pendingAction={pendingAction}
          roomCode={roomCode}
          onRoomCodeChange={onRoomCodeChange}
          onCreateRoom={onCreateRoom}
          onJoinRoom={onJoinRoom}
        />
      ) : (
        <OnlineLobbyRoom
          room={room}
          currentUserId={currentUserId}
          isOnline={isOnline}
          pendingAction={pendingAction}
          onReadyToggle={onReadyToggle}
          onStartRoom={onStartRoom}
          onLeaveRoom={onLeaveRoom}
        />
      )}
    </div>
  );
};
