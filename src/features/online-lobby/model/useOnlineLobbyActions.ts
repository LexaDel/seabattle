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

function getRestoreCode() {
  return useOnlineLobbyStore.getState().restoreCode;
}

export function useOnlineLobbyActions() {
  const setConnectionStatus = useOnlineLobbyStore((state) => state.setConnectionStatus);
  const setRoom = useOnlineLobbyStore((state) => state.setRoom);
  const setGameView = useOnlineLobbyStore((state) => state.setGameView);
  const setRestoreCode = useOnlineLobbyStore((state) => state.setRestoreCode);
  const setError = useOnlineLobbyStore((state) => state.setError);
  const setPendingAction = useOnlineLobbyStore((state) => state.setPendingAction);
  const reset = useOnlineLobbyStore((state) => state.reset);

  return {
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
  };
}
