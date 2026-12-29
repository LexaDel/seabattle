import type { RoomView } from '@seabattle/game-protocol';

import { useOnlineLobbyStore } from './onlineLobbyStore';
import { saveRoomCode } from './restoreRoomStorage';

export function storeLobbyRoomView(view: RoomView): void {
  const store = useOnlineLobbyStore.getState();
  store.setRoom(view);
  store.setRestoreCode(view.roomCode);
  saveRoomCode(view.roomCode);
}
