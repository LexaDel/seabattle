import { useMutation } from '@tanstack/react-query';

import { verifyEmail } from './authApi';

export function useVerifyEmailMutation() {
  return useMutation({
    mutationFn: (token: string) => verifyEmail(token),
  });
}
