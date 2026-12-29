import type { RoomView } from '@seabattle/game-protocol';

import { useOnlineLobbyStore } from './onlineLobbyStore';

export function getCurrentLobbyRoom(): RoomView | null {
  return useOnlineLobbyStore.getState().room;
}
