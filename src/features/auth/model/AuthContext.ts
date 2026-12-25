import type { MessageKey } from '@/shared/i18n';

import { createContext } from 'react';

import type { AuthStatus, AuthUser, LoginInput } from './types';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  restoreError: MessageKey | null;
  login: (input: LoginInput & { rememberMe?: boolean }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  resendVerification: () => Promise<void>;
  retryRestore: () => Promise<void>;
  clearSession: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
