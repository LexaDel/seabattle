import type { AuthTokens } from '../model/types';

import { ApiError } from '../../../shared/api';
import { getAuthTokens } from '../model/authStore';
import { useAuthTokens } from '../model/useAuthTokens';
import { refreshTokens } from './authApi';

export function useAuthorizedRequest() {
  const { setTokens, clearTokens } = useAuthTokens();

  return async function authorizedRequest<T>(request: (accessToken: string) => Promise<T>): Promise<T> {
    const tokens = getAuthTokens();
    if (tokens === null) {
      throw new ApiError('Unauthorized', 401);
    }

    try {
      return await request(tokens.accessToken);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        throw error;
      }
    }

    let nextTokens: AuthTokens;

    try {
      nextTokens = await refreshTokens(tokens.refreshToken);
    } catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) {
        clearTokens();
      }

      throw refreshError;
    }

    setTokens(nextTokens);

    return request(nextTokens.accessToken);
  };
}
