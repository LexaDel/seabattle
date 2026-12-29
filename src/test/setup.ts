import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

import { useAuthStore } from '../features/auth/model/authStore';
import { useOnlineLobbyStore } from '../features/online-lobby/model/onlineLobbyStore';
import { clearRoomCode } from '../features/online-lobby/model/restoreRoomStorage';

afterEach(async () => {
  cleanup();
  if (typeof window === 'undefined') {
    return;
  }

  const { socketSessionManager } = await import('../shared/api/socketSession/socketSessionManager');
  socketSessionManager.setSession(null, null);
  useAuthStore.getState().clearTokens();
  useOnlineLobbyStore.getState().reset();
  clearRoomCode();
});
