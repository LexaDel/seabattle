import type { FC, ReactNode } from 'react';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { IntlProvider } from 'react-intl';

import { APP_TITLES, DEFAULT_LOCALE, isLocale, type Locale, type LocalePreference } from '../config';
import { detectSystemLocale } from '../lib/detectLocale';
import { loadLocalePreference, saveLocalePreference } from '../lib/storage';
import enMessages from '../locales/en.json';
import ruMessages from '../locales/ru.json';

type Messages = Record<string, string>;

const MESSAGES: Record<Locale, Messages> = {
  ru: ruMessages,
  en: enMessages,
};

export interface I18nContextValue {
  locale: Locale;
  preference: LocalePreference;
  setPreference: (preference: LocalePreference) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function resolveLocale(preference: LocalePreference): Locale {
  if (preference === 'system') {
    return detectSystemLocale();
  }

  return isLocale(preference) ? preference : DEFAULT_LOCALE;
}

function applyDocumentLocale(locale: Locale): void {
  if (typeof document === 'undefined') {
    return;
  }

  document.documentElement.lang = locale;
  document.title = APP_TITLES[locale];
}

interface I18nProviderProps {
  children: ReactNode;
  initialPreference?: LocalePreference;
}

export const I18nProvider: FC<I18nProviderProps> = ({ children, initialPreference }) => {
  const [preference, setPreferenceState] = useState<LocalePreference>(
    () => initialPreference ?? loadLocalePreference(),
  );
  const [locale, setLocale] = useState<Locale>(() => {
    const nextLocale = resolveLocale(initialPreference ?? loadLocalePreference());
    applyDocumentLocale(nextLocale);
    return nextLocale;
  });

  const setPreference = useCallback((nextPreference: LocalePreference) => {
    const nextLocale = resolveLocale(nextPreference);
    saveLocalePreference(nextPreference);
    applyDocumentLocale(nextLocale);
    setPreferenceState(nextPreference);
    setLocale(nextLocale);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, preference, setPreference }),
    [locale, preference, setPreference],
  );

  return (
    <I18nContext.Provider value={value}>
      <IntlProvider
        locale={locale}
        defaultLocale={DEFAULT_LOCALE}
        messages={MESSAGES[locale]}
        onError={(error) => {
          if (process.env.NODE_ENV !== 'production') {
            // Missing translations are expected during incremental migration.
            // eslint-disable-next-line no-console
            console.warn(error.message);
          }
        }}
      >
        {children}
      </IntlProvider>
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);

  if (context === null) {
    throw new Error('useI18n must be used within I18nProvider');
  }

  return context;
}
