import type { Locale } from '../config';

import ruAuth from '../locales/ru/auth.json';
import ruCommon from '../locales/ru/common.json';

export type Messages = Record<string, string>;

const ruMessages: Messages = { ...ruCommon, ...ruAuth };

const loaders: Record<Locale, () => Promise<Messages>> = {
  ru: async () => ruMessages,
  en: async () => {
    const [common, auth] = await Promise.all([
      import('../locales/en/common.json'),
      import('../locales/en/auth.json'),
    ]);

    return {
      ...((common.default as Messages) ?? (common as unknown as Messages)),
      ...((auth.default as Messages) ?? (auth as unknown as Messages)),
    };
  },
};

export async function loadMessages(locale: Locale): Promise<Messages> {
  try {
    return await loaders[locale]();
  } catch (error) {
    console.error('[i18n] Failed to load messages', { locale, error });
    return ruMessages;
  }
}

export function getFallbackMessages(): Messages {
  return ruMessages;
}
