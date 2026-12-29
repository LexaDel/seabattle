import { useOnlineLobbyStore } from './onlineLobbyStore';
import { loadRoomCode } from './restoreRoomStorage';

export function getCurrentLobbyRestoreCode(): string | null {
  return useOnlineLobbyStore.getState().restoreCode ?? loadRoomCode();
}
