import type { RoomView } from '@seabattle/game-protocol';

import { useOnlineLobbyStore } from './onlineLobbyStore';
import { saveRoomCode } from './restoreRoomStorage';

export function storeLobbyRoomView(view: RoomView): void {
  const store = useOnlineLobbyStore.getState();
  if (store.room?.roomCode !== view.roomCode || view.status === 'PENDING') {
    store.setGameView(null);
  }
  store.setError(null);
  store.setRoom(view);
  store.setRestoreCode(view.roomCode);
  saveRoomCode(view.roomCode);
}
