import type { ReactNode } from 'react';

import { useContext } from 'react';
import { createIntl, createIntlCache, IntlContext } from 'react-intl';

import { DEFAULT_LOCALE } from '../config';
import { getFallbackMessages, type MessageKey } from '../lib/messages';

export type RichValues = Record<string, ReactNode | ((chunks: ReactNode[]) => ReactNode)>;

export type RichTranslate = (id: MessageKey, values?: RichValues) => ReactNode;

const cache = createIntlCache();
const fallbackIntl = createIntl(
  {
    locale: DEFAULT_LOCALE,
    defaultLocale: DEFAULT_LOCALE,
    messages: getFallbackMessages(),
  },
  cache,
);

export function useRichTranslation(): RichTranslate {
  const intl = (useContext(IntlContext) as unknown as typeof fallbackIntl | null) ?? fallbackIntl;

  return (id, values) => intl.formatMessage({ id }, values as never) as unknown as ReactNode;
}
