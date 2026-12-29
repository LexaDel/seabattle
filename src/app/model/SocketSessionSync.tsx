import type { FC, ReactNode } from 'react';

import { useAuth, useAuthTokens } from '@/features/auth';
import { socketSessionManager } from '@/shared/api';
import { useEffect } from 'react';

interface SocketSessionSyncProps {
  children: ReactNode;
}

export const SocketSessionSync: FC<SocketSessionSyncProps> = ({ children }) => {
  const { status, user } = useAuth();
  const { tokens } = useAuthTokens();
  const activeUser = status === 'authenticated' && user !== null && user.emailVerified ? user : null;
  const accessToken = activeUser !== null && tokens !== null ? tokens.accessToken : null;
  const userId = activeUser?.id ?? null;

  // No cleanup on purpose: logout and user changes are handled by the session effect,
  // while StrictMode remounts must not disconnect and reconnect the shared socket.
  useEffect(() => {
    socketSessionManager.setSession(accessToken, userId);
  }, [accessToken, userId]);

  return <>{children}</>;
};
