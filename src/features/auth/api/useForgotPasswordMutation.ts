import { useMutation } from '@tanstack/react-query';

import { forgotPassword } from './authApi';

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (email: string) => forgotPassword(email),
  });
}
