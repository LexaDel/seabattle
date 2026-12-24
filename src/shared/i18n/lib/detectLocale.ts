import { DEFAULT_LOCALE, isLocale, type Locale } from '../config';

function normalizeLocaleTag(tag: string): Locale | null {
  const normalized = tag.trim().toLowerCase();

  if (normalized.startsWith('ru')) {
    return 'ru';
  }

  if (normalized.startsWith('en')) {
    return 'en';
  }

  return null;
}

export function detectSystemLocale(languages?: readonly string[] | null): Locale {
  const candidates =
    languages && languages.length > 0
      ? languages
      : typeof navigator !== 'undefined'
        ? navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language]
        : [];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || candidate.length === 0) {
      continue;
    }

    const locale = normalizeLocaleTag(candidate);

    if (locale !== null && isLocale(locale)) {
      return locale;
    }
  }

  return DEFAULT_LOCALE;
}
