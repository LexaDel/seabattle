import type { AuthContextValue } from '../../features/auth/model/AuthContext';
import type { AuthStatus, AuthTokens, AuthUser, LoginInput } from '../../features/auth/model/types';

export const AUTH_USER_FIXTURE: AuthUser = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

export const AUTH_USER_UNVERIFIED_FIXTURE: AuthUser = {
  ...AUTH_USER_FIXTURE,
  emailVerified: false,
};

export const AUTH_TOKENS_FIXTURE: AuthTokens = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
};

export const AUTH_NEW_TOKENS_FIXTURE: AuthTokens = {
  accessToken: 'access-2',
  refreshToken: 'refresh-2',
};

export const AUTH_STORAGE_KEY = 'seabattle.auth.tokens';

export type AuthFixtureParameters = Partial<AuthContextValue>;

function createDefaultLogin(user: AuthUser | null) {
  return async (input: LoginInput): Promise<AuthUser> => {
    if (user !== null) {
      return user;
    }

    return {
      id: 'fixture-user',
      email: input.email,
      displayName: input.email.split('@')[0] || 'Игрок',
      emailVerified: true,
    };
  };
}

export function createAuthFixture(parameters: AuthFixtureParameters = {}): AuthContextValue {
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
