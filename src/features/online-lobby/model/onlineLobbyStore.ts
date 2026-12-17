import type { RoomView } from '@seabattle/game-protocol';

import { create } from 'zustand';

export type LobbyConnectionStatus = 'connecting' | 'online' | 'error';
export type LobbyPendingAction = 'create' | 'join' | 'ready' | 'start' | 'leave' | null;

interface OnlineLobbyState {
  connectionStatus: LobbyConnectionStatus;
  room: RoomView | null;
  error: string | null;
  pendingAction: LobbyPendingAction;
  setConnectionStatus: (status: LobbyConnectionStatus) => void;
  setRoom: (room: RoomView | null) => void;
  setError: (error: string | null) => void;
  setPendingAction: (action: LobbyPendingAction) => void;
  reset: () => void;
}

const initialState = {
  connectionStatus: 'connecting' as const,
  room: null,
  error: null,
  pendingAction: null,
};

export const useOnlineLobbyStore = create<OnlineLobbyState>()((set) => ({
  ...initialState,
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setRoom: (room) => set({ room }),
  setError: (error) => set({ error }),
  setPendingAction: (pendingAction) => set({ pendingAction }),
  reset: () => set(initialState),
}));
