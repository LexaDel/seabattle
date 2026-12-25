import { isLocalePreference, LOCALE_STORAGE_KEY, type LocalePreference } from '../config';

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadLocalePreference(): LocalePreference {
  const storage = getStorage();

  if (storage === null) {
    return 'system';
  }

  try {
    const value = storage.getItem(LOCALE_STORAGE_KEY);

    if (isLocalePreference(value)) {
      return value;
    }
  } catch {
    // Ignore storage access errors.
  }

  return 'system';
}

export function saveLocalePreference(preference: LocalePreference): void {
  const storage = getStorage();

  if (storage === null) {
    return;
  }

  try {
    storage.setItem(LOCALE_STORAGE_KEY, preference);
  } catch {
    // Storage may be unavailable (private mode, quota); the in-memory state still works.
  }
}

export function clearLocalePreference(): void {
  const storage = getStorage();

  if (storage === null) {
    return;
  }

  try {
    storage.removeItem(LOCALE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
