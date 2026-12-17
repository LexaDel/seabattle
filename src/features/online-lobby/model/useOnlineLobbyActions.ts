import { useOnlineLobbyStore } from './onlineLobbyStore';

function getConnectionStatus() {
  return useOnlineLobbyStore.getState().connectionStatus;
}

function getRoom() {
  return useOnlineLobbyStore.getState().room;
}

function getPendingAction() {
  return useOnlineLobbyStore.getState().pendingAction;
}

export function useOnlineLobbyActions() {
  const setConnectionStatus = useOnlineLobbyStore((state) => state.setConnectionStatus);
  const setRoom = useOnlineLobbyStore((state) => state.setRoom);
  const setGameView = useOnlineLobbyStore((state) => state.setGameView);
  const setError = useOnlineLobbyStore((state) => state.setError);
  const setPendingAction = useOnlineLobbyStore((state) => state.setPendingAction);
  const reset = useOnlineLobbyStore((state) => state.reset);

  return {
    getConnectionStatus,
    getRoom,
    getPendingAction,
    setConnectionStatus,
    setRoom,
    setGameView,
    setError,
    setPendingAction,
    reset,
  };
}
