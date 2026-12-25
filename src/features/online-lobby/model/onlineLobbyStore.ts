import type { MessageKey } from '@/shared/i18n';
import type { PlayerGameView, RoomView } from '@seabattle/game-protocol';

import { create } from 'zustand';

export type LobbyConnectionStatus = 'connecting' | 'online' | 'error';
export type LobbyPendingAction =
  | 'create'
  | 'join'
  | 'ready'
  | 'start'
  | 'leave'
  | 'shot'
  | 'reconnect'
  | 'placement'
  | null;

interface OnlineLobbyState {
  connectionStatus: LobbyConnectionStatus;
  room: RoomView | null;
  gameView: PlayerGameView | null;
  restoreCode: string | null;
  error: MessageKey | null;
  pendingAction: LobbyPendingAction;
  setConnectionStatus: (status: LobbyConnectionStatus) => void;
  setRoom: (room: RoomView | null) => void;
  setGameView: (gameView: PlayerGameView | null) => void;
  setRestoreCode: (roomCode: string | null) => void;
  setError: (error: MessageKey | null) => void;
  setPendingAction: (action: LobbyPendingAction) => void;
  reset: () => void;
}

const initialState = {
  connectionStatus: 'connecting' as const,
  room: null,
  gameView: null,
  restoreCode: null,
  error: null,
  pendingAction: null,
};

export const useOnlineLobbyStore = create<OnlineLobbyState>()((set) => ({
  ...initialState,
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setRoom: (room) => set({ room }),
  setGameView: (gameView) => set({ gameView }),
  setRestoreCode: (restoreCode) => set({ restoreCode }),
  setError: (error) => set({ error }),
  setPendingAction: (pendingAction) => set({ pendingAction }),
  reset: () => set(initialState),
}));
