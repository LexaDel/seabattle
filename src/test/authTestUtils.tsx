import type { AuthTokens } from '@/features/auth';
import type { FC, ReactNode } from 'react';

import { createQueryClient } from '@/app/lib';
import { AuthProvider } from '@/features/auth';
import { useAuthStore } from '@/features/auth/model/authStore';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { useState } from 'react';

import {
  AUTH_NEW_TOKENS_FIXTURE,
  AUTH_STORAGE_KEY,
  AUTH_TOKENS_FIXTURE,
  AUTH_USER_FIXTURE,
  AUTH_USER_UNVERIFIED_FIXTURE,
} from './fixtures';

interface TestProviderProps {
  children: ReactNode;
}

export const TEST_USER = AUTH_USER_FIXTURE;

export const TEST_USER_UNVERIFIED = AUTH_USER_UNVERIFIED_FIXTURE;

export const TEST_TOKENS = AUTH_TOKENS_FIXTURE;

export const TEST_NEW_TOKENS = AUTH_NEW_TOKENS_FIXTURE;

export const STORAGE_KEY = AUTH_STORAGE_KEY;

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
