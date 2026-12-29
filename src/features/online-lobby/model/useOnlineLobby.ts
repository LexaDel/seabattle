import type { PreparedPlacement } from '@seabattle/game-core';
import type { LeaveRoomResult, RoomView, ShotResult } from '@seabattle/game-protocol';

import { useAuth } from '@/features/auth';
import { emitWithAck, useSocketSession } from '@/shared/api';
import { GAME_EVENTS, ROOM_EVENTS, roomCodeSchema, toPlacementPayload } from '@seabattle/game-protocol';

import type { LobbyPendingAction } from './onlineLobbyStore';

import { getOnlineLobbyErrorMessage } from './errors';
import { clearRoomCode, saveRoomCode } from './restoreRoomStorage';
import { useOnlineLobbyActions } from './useOnlineLobbyActions';
import { useOnlineLobbyState } from './useOnlineLobbyState';

export function useOnlineLobby() {
  const { user } = useAuth();
  const { socket, retry } = useSocketSession();

  const { connectionStatus, room, gameView, restoreCode, error, pendingAction } = useOnlineLobbyState();
  const {
    getConnectionStatus,
    getRoom,
    getPendingAction,
    getRestoreCode,
    setConnectionStatus,
    setRoom,
    setGameView,
    setRestoreCode,
    setError,
    setPendingAction,
  } = useOnlineLobbyActions();

  const isLoggedOut = user === null;

  async function performAction<T>(
    action: Exclude<LobbyPendingAction, null>,
    event: string,
    payload: unknown,
    onSuccess: (result: T) => void,
  ): Promise<boolean> {
    if (socket === null || getPendingAction() !== null || getConnectionStatus() !== 'online') {
      return false;
    }

    setPendingAction(action);
    setError(null);

    try {
      const result = await emitWithAck<T>(socket, event, payload);
      onSuccess(result);
      return true;
    } catch (actionError) {
      setError(getOnlineLobbyErrorMessage(actionError));
      return false;
    } finally {
      setPendingAction(null);
    }
  }

  const createRoom = (): Promise<boolean> =>
    performAction<RoomView>('create', ROOM_EVENTS.CREATE, undefined, (view) => {
      setRoom(view);
      setRestoreCode(view.roomCode);
      saveRoomCode(view.roomCode);
    });

  const joinRoom = (roomCode: string): Promise<boolean> => {
    const parsed = roomCodeSchema.safeParse(roomCode);

    if (!parsed.success) {
      setError('online.error.invalidRoomCode');
      return Promise.resolve(false);
    }

    return performAction<RoomView>('join', ROOM_EVENTS.JOIN, { roomCode: parsed.data }, (view) => {
      setRoom(view);
      setRestoreCode(view.roomCode);
      saveRoomCode(view.roomCode);
    });
  };

  const setReady = (ready: boolean): Promise<boolean> => {
    const currentRoom = getRoom();

    if (currentRoom === null) {
      return Promise.resolve(false);
    }

    return performAction<RoomView>('ready', ROOM_EVENTS.READY, { roomCode: currentRoom.roomCode, ready }, (view) => {
      setRoom(view);
    });
  };

  const startRoom = (): Promise<boolean> => {
    const currentRoom = getRoom();

    if (currentRoom === null) {
      return Promise.resolve(false);
    }

    return performAction<RoomView>('start', ROOM_EVENTS.START, { roomCode: currentRoom.roomCode }, (view) => {
      setRoom(view);
    });
  };

  const leaveRoom = (): Promise<boolean> => {
    const currentRoom = getRoom();

    if (currentRoom === null) {
      return Promise.resolve(true);
    }

    if (currentRoom.status === 'FINISHED' || currentRoom.status === 'FORFEITED') {
      setRoom(null);
      setGameView(null);
      setRestoreCode(null);
      clearRoomCode();
      return Promise.resolve(true);
    }

    return performAction<LeaveRoomResult>('leave', ROOM_EVENTS.LEAVE, { roomCode: currentRoom.roomCode }, (result) => {
      setRoom(result.closed ? null : result.view);
      setRestoreCode(null);
      clearRoomCode();
    });
  };

  const surrenderRoom = (): Promise<boolean> => {
    const currentRoom = getRoom();

    if (currentRoom === null) {
      return Promise.resolve(false);
    }

    return performAction<RoomView>('leave', ROOM_EVENTS.SURRENDER, { roomCode: currentRoom.roomCode }, (view) => {
      setRoom(view);
      setRestoreCode(null);
      clearRoomCode();
    });
  };

  const takeShot = (x: number, y: number): Promise<boolean> => {
    const currentRoom = getRoom();

    if (currentRoom === null) {
      return Promise.resolve(false);
    }

    return performAction<ShotResult>('shot', GAME_EVENTS.SHOT, { roomCode: currentRoom.roomCode, x, y }, (result) => {
      setGameView(result.view);
    });
  };

  const submitPlacement = (placement: PreparedPlacement): Promise<boolean> => {
    const currentRoom = getRoom();

    if (currentRoom === null) {
      return Promise.resolve(false);
    }

    return performAction<RoomView>(
      'placement',
      ROOM_EVENTS.PLACEMENT,
      toPlacementPayload(currentRoom.roomCode, placement),
      (view) => {
        setRoom(view);
      },
    );
  };

  const reconnectRoom = async (): Promise<boolean> => {
    const roomCode = getRestoreCode();

    if (roomCode === null) {
      return false;
    }

    if (socket === null || getPendingAction() !== null || getConnectionStatus() !== 'online') {
      return false;
    }

    setPendingAction('reconnect');
    setError(null);

    try {
      const view = await emitWithAck<RoomView>(socket, ROOM_EVENTS.RECONNECT, { roomCode });
      setRoom(view);
      setRestoreCode(view.roomCode);
      saveRoomCode(view.roomCode);
      return true;
    } catch (actionError) {
      setError(getOnlineLobbyErrorMessage(actionError));
      setRestoreCode(null);
      clearRoomCode();
      return false;
    } finally {
      setPendingAction(null);
    }
  };

  const dismissRestore = () => {
    setRestoreCode(null);
    clearRoomCode();
  };

  const retryConnection = () => {
    setConnectionStatus('connecting');
    setError(null);
    retry();
  };

  return {
    connectionStatus: isLoggedOut ? 'error' : connectionStatus,
    room,
    gameView,
    restoreCode,
    error: isLoggedOut ? 'online.error.loginRequired' : error,
    pendingAction,
    currentUserId: user?.id ?? '',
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
  };
}
