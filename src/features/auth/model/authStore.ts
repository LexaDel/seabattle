import { create } from 'zustand';

import type { AuthTokens } from './types';

import { clearTokens as clearStoredTokens, loadTokens, saveTokens } from './authStorage';

interface AuthStoreState {
  tokens: AuthTokens | null;
  rememberMe: boolean;
  setTokens: (tokens: AuthTokens, rememberMe?: boolean) => void;
  clearTokens: () => void;
}

const STORAGE_KEY = 'seabattle.auth.tokens';

function getInitialRememberMe(): boolean {
  try {
    if (window.localStorage.getItem(STORAGE_KEY) !== null) {
      return true;
    }

    if (window.sessionStorage.getItem(STORAGE_KEY) !== null) {
      return false;
    }
  } catch {
    // Ignore storage access errors.
  }

  return true;
}

export const useAuthStore = create<AuthStoreState>()((set) => ({
  tokens: loadTokens(),
  rememberMe: getInitialRememberMe(),
  setTokens: (tokens, rememberMe) => {
    const nextRememberMe = rememberMe ?? useAuthStore.getState().rememberMe;
    saveTokens(tokens, nextRememberMe);
    set({ tokens, rememberMe: nextRememberMe });
  },
  clearTokens: () => {
    clearStoredTokens();
    set({ tokens: null, rememberMe: true });
  },
}));

export function getAuthTokens(): AuthTokens | null {
  return useAuthStore.getState().tokens;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) {
      return;
    }
    if (event.storageArea !== null && event.storageArea !== window.localStorage) {
      return;
    }

    if (event.newValue === null) {
      useAuthStore.getState().clearTokens();
      return;
    }

    const nextTokens = loadTokens();
    if (nextTokens === null) {
      useAuthStore.getState().clearTokens();
      return;
    }
    if (nextTokens.accessToken === useAuthStore.getState().tokens?.accessToken) {
      return;
    }

    useAuthStore.setState({ tokens: nextTokens, rememberMe: true });
  });
}
