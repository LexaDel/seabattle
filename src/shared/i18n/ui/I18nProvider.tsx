import type { FC, ReactNode } from 'react';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { IntlProvider } from 'react-intl';

import { APP_TITLES, DEFAULT_LOCALE, isLocale, type Locale, type LocalePreference } from '../config';
import { detectSystemLocale } from '../lib/detectLocale';
import { getFallbackMessages, loadMessages, type Messages } from '../lib/messages';
import { loadLocalePreference, saveLocalePreference } from '../lib/storage';

export interface I18nContextValue {
  locale: Locale;
  preference: LocalePreference;
  setPreference: (preference: LocalePreference) => void;
}

interface I18nState {
  locale: Locale;
  messages: Messages;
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

function handleIntlError(error: { message: string }): void {
  if (process.env.NODE_ENV !== 'production') {
    // Missing translations are expected during incremental migration.
    console.warn(error.message);
  }
}

interface I18nProviderProps {
  children: ReactNode;
  initialPreference?: LocalePreference;
}

export const I18nProvider: FC<I18nProviderProps> = ({ children, initialPreference: initialPreferenceProp }) => {
  const [initialPreference] = useState<LocalePreference>(() => initialPreferenceProp ?? loadLocalePreference());
  const [preference, setPreferenceState] = useState<LocalePreference>(initialPreference);
  const initialLocale = resolveLocale(initialPreference);
  const [state, setState] = useState<I18nState | null>(() => {
    if (initialLocale === DEFAULT_LOCALE) {
      applyDocumentLocale(initialLocale);
      return { locale: initialLocale, messages: getFallbackMessages() };
    }

    return null;
  });
  const stateRef = useRef(state);
  const requestRef = useRef(0);

  const loadLocale = useCallback((targetLocale: Locale) => {
    const requestId = ++requestRef.current;

    void loadMessages(targetLocale)
      .then((nextMessages) => {
        if (requestId !== requestRef.current) {
          return;
        }

        const nextState: I18nState = { locale: targetLocale, messages: nextMessages };
        stateRef.current = nextState;
        applyDocumentLocale(targetLocale);
        setState(nextState);
      })
      .catch((error: unknown) => {
        console.error('[i18n] Failed to apply messages', { locale: targetLocale, error });

        if (requestId !== requestRef.current) {
          return;
        }

        const fallbackState: I18nState = { locale: DEFAULT_LOCALE, messages: getFallbackMessages() };
        stateRef.current = fallbackState;
        applyDocumentLocale(DEFAULT_LOCALE);
        setState(fallbackState);
      });
  }, []);

  useEffect(() => {
    if (stateRef.current !== null) {
      return;
    }

    loadLocale(initialLocale);
  }, [initialLocale, loadLocale]);

  useEffect(
    () => () => {
      requestRef.current += 1;
    },
    [],
  );

  const setPreference = useCallback(
    (nextPreference: LocalePreference) => {
      saveLocalePreference(nextPreference);
      setPreferenceState(nextPreference);

      const nextLocale = resolveLocale(nextPreference);

      if (stateRef.current?.locale === nextLocale) {
        requestRef.current += 1;
        return;
      }

      loadLocale(nextLocale);
    },
    [loadLocale],
  );

  if (state === null) {
    return <div className="i18n-loading" role="status" aria-busy="true" data-testid="i18n-loading" />;
  }

  const contextValue: I18nContextValue = { locale: state.locale, preference, setPreference };

  return (
    <I18nContext.Provider value={contextValue}>
      <IntlProvider
        locale={state.locale}
        defaultLocale={DEFAULT_LOCALE}
        messages={state.messages}
        onError={handleIntlError}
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
