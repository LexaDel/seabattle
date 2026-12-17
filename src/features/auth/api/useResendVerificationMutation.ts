import { useMutation } from '@tanstack/react-query';

import { resendVerificationEmail } from './authApi';
import { useAuthorizedRequest } from './useAuthorizedRequest';

export function useResendVerificationMutation() {
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: async (): Promise<void> => {
      await authorizedRequest((accessToken) => resendVerificationEmail(accessToken));
    },
  });
}
