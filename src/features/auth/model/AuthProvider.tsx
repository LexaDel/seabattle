import type { FC, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';

import type { AuthStatus } from './types';

import { useLoginMutation } from '../api/useLoginMutation';
import { useLogoutMutation } from '../api/useLogoutMutation';
import { useMeQuery } from '../api/useMeQuery';
import { useRefreshUserMutation } from '../api/useRefreshUserMutation';
import { useResendVerificationMutation } from '../api/useResendVerificationMutation';
import { AuthContext } from './AuthContext';
import { loadTokens } from './authStorage';
import { getAuthErrorMessage } from './errors';
import { useAuthTokens } from './useAuthTokens';
import { useClearSession } from './useClearSession';

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: FC<AuthProviderProps> = ({ children }) => {
  const t = useTranslation();
  const { tokens, setTokens } = useAuthTokens();
  const meQuery = useMeQuery();
  const { mutateAsync: login } = useLoginMutation();
  const { mutateAsync: logout } = useLogoutMutation();
  const { mutateAsync: refreshUser } = useRefreshUserMutation();
  const { mutateAsync: resendVerification } = useResendVerificationMutation();
  const clearSession = useClearSession();

  const user = tokens === null ? null : (meQuery.data ?? null);
  const status: AuthStatus =
    tokens === null
      ? 'guest'
      : user !== null
        ? 'authenticated'
        : meQuery.isError && !meQuery.isFetching
          ? 'guest'
          : 'loading';
  const restoreError =
    tokens !== null && user === null && !meQuery.isFetching && meQuery.error !== null
      ? getAuthErrorMessage(meQuery.error, t)
      : null;

  const retryRestore = async (): Promise<void> => {
    const storedTokens = tokens ?? loadTokens();

    if (storedTokens === null) {
      return;
    }

    if (tokens === null) {
      setTokens(storedTokens);
    }

    try {
      await refreshUser();
    } catch {
      // The query exposes the restore error in the provider state.
    }
  };

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        restoreError,
        login,
        logout,
        refreshUser,
        resendVerification,
        retryRestore,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
