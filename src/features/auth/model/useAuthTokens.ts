import { useAuthStore } from './authStore';

export function useAuthTokens() {
  const tokens = useAuthStore((state) => state.tokens);
  const setTokens = useAuthStore((state) => state.setTokens);
  const clearTokens = useAuthStore((state) => state.clearTokens);

  return { tokens, setTokens, clearTokens };
}
