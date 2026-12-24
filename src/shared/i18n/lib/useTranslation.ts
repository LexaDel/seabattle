import { useCallback, useContext } from 'react';
import { createIntl, createIntlCache, IntlContext } from 'react-intl';

import { DEFAULT_LOCALE } from '../config';
import { getFallbackMessages } from '../lib/messages';

type MessageValues = Record<string, string | number | boolean | Date | null | undefined>;

const cache = createIntlCache();
const fallbackIntl = createIntl(
  {
    locale: DEFAULT_LOCALE,
    defaultLocale: DEFAULT_LOCALE,
    messages: getFallbackMessages(),
  },
  cache,
);

export function useTranslation(): (id: string, values?: MessageValues) => string {
  const intl = useContext(IntlContext) ?? fallbackIntl;

  return useCallback(
    (id: string, values?: MessageValues) => {
      const result = intl.formatMessage({ id }, values as never);
      return typeof result === 'string' ? result : String(result);
    },
    [intl],
  );
}
