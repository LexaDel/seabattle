import type { PlayerGameView, RoomClosedEvent, RoomErrorEvent, RoomView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { emitWithAck, socketSessionManager, useSocketEvent } from '@/shared/api';
import { GAME_EVENTS, ROOM_EVENTS } from '@seabattle/game-protocol';
import { useEffect, useRef } from 'react';

import { getOnlineLobbyErrorMessage } from './errors';
import { clearRoomCode, loadRoomCode, saveRoomCode } from './restoreRoomStorage';
import { useOnlineLobbyActions } from './useOnlineLobbyActions';

export const OnlineLobbyRealtimeBridge: FC = () => {
  const { user } = useAuth();
  const { getRoom, getRestoreCode, setConnectionStatus, setRoom, setGameView, setRestoreCode, setError, reset } =
    useOnlineLobbyActions();
  const activeUserId = user !== null && user.emailVerified ? user.id : null;
  const previousUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const previousUserId = previousUserIdRef.current;

    if (activeUserId === null) {
      if (previousUserId !== null) {
        reset();
        clearRoomCode();
      }

      previousUserIdRef.current = null;
      return;
    }

    if (previousUserId !== null && previousUserId !== activeUserId) {
      reset();
      clearRoomCode();
    }

    if (getRoom() === null && getRestoreCode() === null) {
      setRestoreCode(loadRoomCode());
    }

    previousUserIdRef.current = activeUserId;
  }, [activeUserId, getRestoreCode, getRoom, reset, setRestoreCode]);

  useSocketEvent('connect', () => {
    setConnectionStatus('online');
    setError(null);

    const currentRoom = getRoom();
    const socket = socketSessionManager.getSnapshot().socket;

    if (currentRoom === null || socket === null) {
      return;
    }

    void emitWithAck<RoomView>(socket, ROOM_EVENTS.RECONNECT, { roomCode: currentRoom.roomCode })
      .then((view) => {
        if (socketSessionManager.getSnapshot().socket === socket) {
          setRoom(view);
        }
      })
      .catch((reconnectError: unknown) => {
        if (socketSessionManager.getSnapshot().socket !== socket) {
          return;
        }

        setError(getOnlineLobbyErrorMessage(reconnectError));
        setRoom(null);
        setGameView(null);
        setRestoreCode(null);
        clearRoomCode();
      });
  });

  useSocketEvent('disconnect', () => {
    setConnectionStatus('connecting');
  });

  useSocketEvent('connect_error', (connectError: Error) => {
    setConnectionStatus('error');
    setError(getOnlineLobbyErrorMessage(connectError));
  });

  useSocketEvent(ROOM_EVENTS.STATE, (view: RoomView) => {
    setRoom(view);
    setRestoreCode(view.roomCode);
    saveRoomCode(view.roomCode);

    if (view.status === 'PENDING') {
      setGameView(null);
    }
  });

  useSocketEvent(ROOM_EVENTS.CLOSED, (event: RoomClosedEvent) => {
    setRoom(null);
    setGameView(null);
    setRestoreCode(null);
    clearRoomCode();
    setError(getOnlineLobbyErrorMessage(new Error(event.reason)));
  });

  useSocketEvent(ROOM_EVENTS.ERROR, (event: RoomErrorEvent) => {
    setError(getOnlineLobbyErrorMessage(new Error(event.message)));
  });

  useSocketEvent(GAME_EVENTS.STATE, (view: PlayerGameView) => {
    setGameView(view);
  });

  return null;
};
