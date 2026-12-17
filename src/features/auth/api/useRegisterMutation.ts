import { useMutation } from '@tanstack/react-query';

import type { RegisterInput } from '../model/types';

import { register } from './authApi';

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (input: RegisterInput) => register(input),
  });
}
