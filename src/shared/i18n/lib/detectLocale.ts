import { DEFAULT_LOCALE, type Locale } from '../config';

function normalizeLocaleTag(tag: string): Locale | null {
  const normalized = tag.trim().toLowerCase();
  const match = /^(ru|en)(?:-|$)/.exec(normalized);

  if (match === null) {
    return null;
  }

  return match[1] === 'ru' ? 'ru' : 'en';
}

export function detectSystemLocale(languages?: readonly string[] | null): Locale {
  const candidates =
    languages && languages.length > 0
      ? languages
      : typeof navigator !== 'undefined'
        ? (() => {
            const browserLanguages = navigator.languages ?? [];

            if (browserLanguages.length > 0) {
              return browserLanguages;
            }

            return navigator.language ? [navigator.language] : [];
          })()
        : [];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || candidate.length === 0) {
      continue;
    }

    const locale = normalizeLocaleTag(candidate);

    if (locale !== null) {
      return locale;
    }
  }

  return DEFAULT_LOCALE;
}
