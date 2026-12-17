import type { AuthTokens } from './types';

const STORAGE_KEY = 'seabattle.auth.tokens';

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isTokens(value: unknown): value is AuthTokens {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.accessToken === 'string' &&
    record.accessToken.length > 0 &&
    typeof record.refreshToken === 'string' &&
    record.refreshToken.length > 0
  );
}

export function loadTokens(): AuthTokens | null {
  const storage = getStorage();

  if (storage === null) {
    return null;
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);

    if (raw === null) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (isTokens(parsed)) {
      return parsed;
    }

    storage.removeItem(STORAGE_KEY);
    return null;
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
    return null;
  }
}

export function saveTokens(tokens: AuthTokens): void {
  const storage = getStorage();

  if (storage === null) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Storage may be unavailable (private mode, quota); the session still works in memory.
  }
}

export function clearTokens(): void {
  const storage = getStorage();

  if (storage === null) {
    return;
  }

  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
