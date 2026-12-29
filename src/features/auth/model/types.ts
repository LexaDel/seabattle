export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  // Own user's persisted visibility mode from /auth/me; never present on other users' refs.
  presenceMode?: 'AUTO' | 'INVISIBLE';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export type AuthStatus = 'loading' | 'authenticated' | 'guest';
