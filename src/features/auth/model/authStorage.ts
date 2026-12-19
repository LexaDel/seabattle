import type { AuthTokens } from './types';

const STORAGE_KEY = 'seabattle.auth.tokens';

function getStorage(kind: 'local' | 'session'): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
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

function readTokens(storage: Storage | null): AuthTokens | null {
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

export function loadTokens(): AuthTokens | null {
  return readTokens(getStorage('local')) ?? readTokens(getStorage('session'));
}

export function saveTokens(tokens: AuthTokens, rememberMe = true): void {
  const primary = getStorage(rememberMe ? 'local' : 'session');
  const secondary = getStorage(rememberMe ? 'session' : 'local');

  try {
    secondary?.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }

  if (primary === null) {
    return;
  }

  try {
    primary.setItem(STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Storage may be unavailable (private mode, quota); the session still works in memory.
  }
}

export function clearTokens(): void {
  for (const kind of ['local', 'session'] as const) {
    const storage = getStorage(kind);
    if (storage === null) {
      continue;
    }

    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }
}
