import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { AuthUser, LoginInput } from '../model/types';

import { useAuthTokens } from '../model/useAuthTokens';
import { login } from './authApi';
import { AUTH_ME_QUERY_KEY } from './useMeQuery';

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const { setTokens } = useAuthTokens();

  return useMutation({
    mutationFn: async (input: LoginInput): Promise<AuthUser> => {
      const session = await login(input);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, session.user);
      setTokens(session.tokens);

      return session.user;
    },
  });
}
