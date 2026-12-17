import { create } from 'zustand';

import type { AuthTokens } from './types';

import { clearTokens as clearStoredTokens, loadTokens, saveTokens } from './authStorage';

interface AuthStoreState {
  tokens: AuthTokens | null;
  setTokens: (tokens: AuthTokens) => void;
  clearTokens: () => void;
}

export const useAuthStore = create<AuthStoreState>()((set) => ({
  tokens: loadTokens(),
  setTokens: (tokens) => {
    saveTokens(tokens);
    set({ tokens });
  },
  clearTokens: () => {
    clearStoredTokens();
    set({ tokens: null });
  },
}));

export function getAuthTokens(): AuthTokens | null {
  return useAuthStore.getState().tokens;
}
