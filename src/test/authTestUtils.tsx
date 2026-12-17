import type { FC, ReactNode } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { useState } from 'react';

import type { AuthTokens } from '../features/auth/model/types';

import { createQueryClient } from '../app/lib/queryClient';
import { AuthProvider } from '../features/auth/model/AuthProvider';
import { useAuthStore } from '../features/auth/model/authStore';

interface TestProviderProps {
  children: ReactNode;
}

export const TEST_USER = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

export const TEST_USER_UNVERIFIED = {
  ...TEST_USER,
  emailVerified: false,
};

export const TEST_TOKENS = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
};

export const TEST_NEW_TOKENS = {
  accessToken: 'access-2',
  refreshToken: 'refresh-2',
};

export const STORAGE_KEY = 'seabattle.auth.tokens';

export const QueryTestProvider: FC<TestProviderProps> = ({ children }) => {
  const [queryClient] = useState(createQueryClient);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

export const AuthTestProvider: FC<TestProviderProps> = ({ children }) => (
  <QueryTestProvider>
    <AuthProvider>{children}</AuthProvider>
  </QueryTestProvider>
);

export function renderWithQuery(ui: ReactNode) {
  return render(<QueryTestProvider>{ui}</QueryTestProvider>);
}

export function renderWithAuth(ui: ReactNode) {
  return render(<AuthTestProvider>{ui}</AuthTestProvider>);
}

export function seedAuthTokens(tokens: AuthTokens = TEST_TOKENS): void {
  useAuthStore.getState().setTokens(tokens);
}

export function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}
