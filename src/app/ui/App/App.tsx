import type { FC } from 'react';

import { AuthProvider } from '@/features/auth';
import { FriendsRealtimeBridge, InvitesRealtimeBridge } from '@/features/friends';
import { OnlineLobbyRealtimeBridge } from '@/features/online-lobby';
import { I18nProvider } from '@/shared/i18n';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { createQueryClient } from '../../lib';
import { SocketSessionSync } from '../../model';
import { AppRouter } from '../../router';

export const App: FC = () => {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <SocketSessionSync>
            <OnlineLobbyRealtimeBridge />
            <FriendsRealtimeBridge />
            <InvitesRealtimeBridge />
            <AppRouter />
          </SocketSessionSync>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
};
