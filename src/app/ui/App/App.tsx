import type { FC } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { AuthProvider } from '../../../features/auth';
import { createQueryClient } from '../../lib';
import { AppRouter } from '../../router';

import './App.scss';

export const App: FC = () => {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </QueryClientProvider>
  );
};
