export const LOCALES = ['ru', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'ru';

export const LOCALE_STORAGE_KEY = 'seabattle.locale';

export type LocalePreference = 'system' | Locale;

export const LOCALE_LABELS: Record<Locale, string> = {
  ru: 'Русский',
  en: 'English',
};

export const APP_TITLES: Record<Locale, string> = {
  ru: 'Морской бой',
  en: 'Battleship',
};

export function isLocale(value: unknown): value is Locale {
  return value === 'ru' || value === 'en';
}

export function isLocalePreference(value: unknown): value is LocalePreference {
  return value === 'system' || isLocale(value);
}
