import { useOnlineLobbyStore } from './onlineLobbyStore';

export function useOnlineLobbyState() {
  const connectionStatus = useOnlineLobbyStore((state) => state.connectionStatus);
  const room = useOnlineLobbyStore((state) => state.room);
  const gameView = useOnlineLobbyStore((state) => state.gameView);
  const restoreCode = useOnlineLobbyStore((state) => state.restoreCode);
  const error = useOnlineLobbyStore((state) => state.error);
  const pendingAction = useOnlineLobbyStore((state) => state.pendingAction);

  return { connectionStatus, room, gameView, restoreCode, error, pendingAction };
}
