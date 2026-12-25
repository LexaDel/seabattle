import type { PreparedPlacement } from '@seabattle/game-core';
import type {
  LeaveRoomResult,
  PlayerGameView,
  RoomClosedEvent,
  RoomErrorEvent,
  RoomView,
  ShotResult,
} from '@seabattle/game-protocol';
import type { Socket } from 'socket.io-client';

import { getAuthTokens, useAuth } from '@/features/auth';
import { createSocket, emitWithAck } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { GAME_EVENTS, ROOM_EVENTS, roomCodeSchema, toPlacementPayload } from '@seabattle/game-protocol';
import { useEffect, useRef } from 'react';

import type { LobbyPendingAction } from './onlineLobbyStore';

import { getOnlineLobbyErrorMessage } from './errors';
import { clearRoomCode, loadRoomCode, saveRoomCode } from './restoreRoomStorage';
import { useOnlineLobbyActions } from './useOnlineLobbyActions';
import { useOnlineLobbyState } from './useOnlineLobbyState';

export function useOnlineLobby() {
  const { user } = useAuth();
  const t = useTranslation();
  const tRef = useRef(t);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    tRef.current = t;
  });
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
    reset,
  } = useOnlineLobbyActions();

  useEffect(() => {
    const tokens = getAuthTokens();
    reset();
    setRestoreCode(loadRoomCode());

    if (tokens === null) {
      setConnectionStatus('error');
      setError(tRef.current('online.error.loginRequired'));
      return;
    }

    let active = true;
    const socket = createSocket(tokens.accessToken);
    socketRef.current = socket;

    const handleConnect = () => {
      if (!active) {
        return;
      }

      setConnectionStatus('online');
      setError(null);
      const currentRoom = getRoom();

      if (currentRoom !== null) {
        void emitWithAck<RoomView>(socket, ROOM_EVENTS.RECONNECT, { roomCode: currentRoom.roomCode })
          .then((view) => {
            if (active) {
              setRoom(view);
            }
          })
          .catch((reconnectError: unknown) => {
            if (active) {
              setError(getOnlineLobbyErrorMessage(reconnectError, tRef.current));
              setRoom(null);
              setGameView(null);
              setRestoreCode(null);
              clearRoomCode();
            }
          });
      }
    };
    const handleDisconnect = () => {
      if (active) {
        setConnectionStatus('connecting');
      }
    };
    const handleConnectError = (connectError: Error) => {
      if (active) {
        setConnectionStatus('error');
        setError(getOnlineLobbyErrorMessage(connectError, tRef.current));
      }
    };
    const handleRoomState = (view: RoomView) => {
      if (active) {
        setRoom(view);
        setRestoreCode(view.roomCode);
        saveRoomCode(view.roomCode);

        if (view.status === 'PENDING') {
          setGameView(null);
        }
      }
    };
    const handleRoomClosed = (event: RoomClosedEvent) => {
      if (active) {
        setRoom(null);
        setGameView(null);
        setRestoreCode(null);
        clearRoomCode();
        setError(getOnlineLobbyErrorMessage(new Error(event.reason), tRef.current));
      }
    };
    const handleRoomError = (event: RoomErrorEvent) => {
      if (active) {
        setError(getOnlineLobbyErrorMessage(new Error(event.message), tRef.current));
      }
    };
    const handleGameState = (view: PlayerGameView) => {
      if (active) {
        setGameView(view);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on(ROOM_EVENTS.STATE, handleRoomState);
    socket.on(ROOM_EVENTS.CLOSED, handleRoomClosed);
    socket.on(ROOM_EVENTS.ERROR, handleRoomError);
    socket.on(GAME_EVENTS.STATE, handleGameState);
    socket.connect();

    return () => {
      active = false;
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      reset();
    };
  }, [getRoom, reset, setConnectionStatus, setError, setGameView, setRestoreCode, setRoom]);

  async function performAction<T>(
    action: Exclude<LobbyPendingAction, null>,
    event: string,
    payload: unknown,
    onSuccess: (result: T) => void,
  ): Promise<boolean> {
    const socket = socketRef.current;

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
      setError(getOnlineLobbyErrorMessage(actionError, tRef.current));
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
      setError(tRef.current('online.error.invalidRoomCode'));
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

    const socket = socketRef.current;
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
      setError(getOnlineLobbyErrorMessage(actionError, tRef.current));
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
    socketRef.current?.connect();
  };

  return {
    connectionStatus,
    room,
    gameView,
    restoreCode,
    error,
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
