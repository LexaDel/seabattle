import { useMutation } from '@tanstack/react-query';

import type { AuthTokens } from '../model/types';

import { ApiError } from '../../../shared/api';
import { getAuthTokens } from '../model/authStore';
import { useClearSession } from '../model/useClearSession';
import { logout, refreshTokens } from './authApi';

async function finishLogout(tokens: AuthTokens): Promise<void> {
  try {
    await logout(tokens.accessToken, tokens.refreshToken);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      return;
    }

    try {
      const nextTokens = await refreshTokens(tokens.refreshToken);
      await logout(nextTokens.accessToken, nextTokens.refreshToken);
    } catch {
      // The server session expires on its own if it could not be invalidated now.
    }
  }
}

export function useLogoutMutation() {
  const clearSession = useClearSession();

  return useMutation({
    mutationFn: async () => {
      const tokens = getAuthTokens();
      clearSession();

      if (tokens !== null) {
        await finishLogout(tokens);
      }
    },
  });
}
