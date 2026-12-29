import type { PresenceMode } from './types';

const PRESENCE_MODE_STORAGE_PREFIX = 'seabattle.presence-mode.';

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function getStorageKey(userId: string): string {
  return `${PRESENCE_MODE_STORAGE_PREFIX}${userId}`;
}

export function loadPresenceMode(userId: string): PresenceMode {
  if (userId.length === 0) {
    return 'AUTO';
  }

  const storage = getStorage();

  if (storage === null) {
    return 'AUTO';
  }

  try {
    const storedMode = storage.getItem(getStorageKey(userId));

    return storedMode === 'INVISIBLE' ? 'INVISIBLE' : 'AUTO';
  } catch {
    return 'AUTO';
  }
}

export function savePresenceMode(userId: string, mode: PresenceMode): void {
  if (userId.length === 0) {
    return;
  }

  const storage = getStorage();

  if (storage === null) {
    return;
  }

  try {
    storage.setItem(getStorageKey(userId), mode);
  } catch {
    // Storage may be unavailable (private mode, quota); the server mode is still applied.
  }
}
