import { useQueryClient } from '@tanstack/react-query';

import { AUTH_ME_QUERY_KEY } from '../api/useMeQuery';
import { useAuthTokens } from './useAuthTokens';

export function useClearSession() {
  const queryClient = useQueryClient();
  const { clearTokens } = useAuthTokens();

  return () => {
    clearTokens();
    queryClient.removeQueries({ queryKey: AUTH_ME_QUERY_KEY });
  };
}
