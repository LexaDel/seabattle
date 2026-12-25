import type { FC } from 'react';

import { AuthProvider } from '@/features/auth';
import { I18nProvider } from '@/shared/i18n';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { createQueryClient } from '../../lib';
import { AppRouter } from '../../router';

export const App: FC = () => {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
};
