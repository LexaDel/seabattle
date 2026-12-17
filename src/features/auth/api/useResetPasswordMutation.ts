import { useMutation } from '@tanstack/react-query';

import { resetPassword } from './authApi';

export function useResetPasswordMutation(token: string) {
  return useMutation({
    mutationFn: (password: string) => resetPassword(token, password),
  });
}
