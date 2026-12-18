import type { Decorator } from '@storybook/react';
import type { ReactNode } from 'react';

import { useMemo } from 'react';

import type { AuthContextValue } from '../../src/features/auth/model/AuthContext';
import type { AuthStatus, AuthUser, LoginInput } from '../../src/features/auth/model/types';

import { AuthContext } from '../../src/features/auth/model/AuthContext';

export type StorybookAuthParameters = Partial<AuthContextValue>;

interface StorybookAuthProviderProps {
  children: ReactNode;
  parameters: StorybookAuthParameters;
}

function createDefaultLogin(user: AuthUser | null) {
  return async (input: LoginInput): Promise<AuthUser> => {
    if (user !== null) {
      return user;
    }

    return {
      id: 'storybook-user',
      email: input.email,
      displayName: input.email.split('@')[0] || 'Игрок',
      emailVerified: true,
    };
  };
}

function createAuthValue(parameters: StorybookAuthParameters): AuthContextValue {
  const user = parameters.user ?? null;
  const status: AuthStatus = parameters.status ?? (user === null ? 'guest' : 'authenticated');

  return {
    status,
    user,
    restoreError: parameters.restoreError ?? null,
    login: parameters.login ?? createDefaultLogin(user),
    logout: parameters.logout ?? (async () => {}),
    refreshUser: parameters.refreshUser ?? (async () => user),
    resendVerification: parameters.resendVerification ?? (async () => {}),
    retryRestore: parameters.retryRestore ?? (async () => {}),
    clearSession: parameters.clearSession ?? (() => {}),
  };
}

function StorybookAuthProvider({ children, parameters }: StorybookAuthProviderProps) {
  const value = useMemo(() => createAuthValue(parameters), [parameters]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const withAuth: Decorator = (Story, context) => {
  const parameters = (context.parameters.auth ?? {}) as StorybookAuthParameters;

  return (
    <StorybookAuthProvider parameters={parameters}>
      <Story />
    </StorybookAuthProvider>
  );
};
