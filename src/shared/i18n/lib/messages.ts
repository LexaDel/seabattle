import type { Locale } from '../config';

import ruAuth from '../locales/ru/auth.json';
import ruCommon from '../locales/ru/common.json';
import ruGame from '../locales/ru/game.json';
import ruHome from '../locales/ru/home.json';
import ruProfile from '../locales/ru/profile.json';

export type Messages = Record<string, string>;

const ruMessages: Messages = { ...ruCommon, ...ruAuth, ...ruGame, ...ruHome, ...ruProfile };

const loaders: Record<Locale, () => Promise<Messages>> = {
  ru: async () => ruMessages,
  en: async () => {
    const [common, auth, game, home, profile] = await Promise.all([
      import('../locales/en/common.json'),
      import('../locales/en/auth.json'),
      import('../locales/en/game.json'),
      import('../locales/en/home.json'),
      import('../locales/en/profile.json'),
    ]);

    return {
      ...((common.default as Messages) ?? (common as unknown as Messages)),
      ...((auth.default as Messages) ?? (auth as unknown as Messages)),
      ...((game.default as Messages) ?? (game as unknown as Messages)),
      ...((home.default as Messages) ?? (home as unknown as Messages)),
      ...((profile.default as Messages) ?? (profile as unknown as Messages)),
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
