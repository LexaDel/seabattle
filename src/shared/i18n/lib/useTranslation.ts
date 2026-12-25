import { useCallback, useContext } from 'react';
import { createIntl, createIntlCache, IntlContext } from 'react-intl';

import { DEFAULT_LOCALE } from '../config';
import { getFallbackMessages, type Translate } from '../lib/messages';

const cache = createIntlCache();
const fallbackIntl = createIntl(
  {
    locale: DEFAULT_LOCALE,
    defaultLocale: DEFAULT_LOCALE,
    messages: getFallbackMessages(),
  },
  cache,
);

export function useTranslation(): Translate {
  const intl = useContext(IntlContext) ?? fallbackIntl;

  return useCallback<Translate>(
    (id, values) => {
      const result = intl.formatMessage({ id }, values as never);
      return typeof result === 'string' ? result : String(result);
    },
    [intl],
  );
}
