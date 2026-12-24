export { I18nProvider, useI18n } from './ui/I18nProvider';
export type { I18nContextValue } from './ui/I18nProvider';
export {
  APP_TITLES,
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  LOCALE_STORAGE_KEY,
  LOCALES,
  isLocale,
  isLocalePreference,
} from './config';
export type { Locale, LocalePreference } from './config';
export { detectSystemLocale } from './lib/detectLocale';
export { clearLocalePreference, loadLocalePreference, saveLocalePreference } from './lib/storage';
export { formatDate, formatNumber, formatPercent } from './lib/formatters';
export { useTranslation } from './lib/useTranslation';
export { useRichTranslation } from './lib/useRichTranslation';
