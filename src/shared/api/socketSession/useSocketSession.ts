import { useSyncExternalStore } from 'react';

import { socketSessionManager } from './socketSessionManager';

export function useSocketSession() {
  const snapshot = useSyncExternalStore(
    socketSessionManager.subscribe,
    socketSessionManager.getSnapshot,
    socketSessionManager.getSnapshot,
  );

  return {
    socket: snapshot.socket,
    status: snapshot.status,
    error: snapshot.error,
    retry: socketSessionManager.retry,
  };
}
