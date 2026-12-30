import type { Locale } from '../config';

import ruAuth from '../locales/ru/auth.json';
import ruCommon from '../locales/ru/common.json';
import ruFriends from '../locales/ru/friends.json';
import ruGame from '../locales/ru/game.json';
import ruHistory from '../locales/ru/history.json';
import ruHome from '../locales/ru/home.json';
import ruProfile from '../locales/ru/profile.json';
import ruRating from '../locales/ru/rating.json';

export type Messages = Record<string, string>;

export type MessageKey =
  | keyof typeof ruCommon
  | keyof typeof ruAuth
  | keyof typeof ruFriends
  | keyof typeof ruGame
  | keyof typeof ruHistory
  | keyof typeof ruHome
  | keyof typeof ruProfile
  | keyof typeof ruRating;

export type MessageValues = Record<string, string | number | boolean | Date | null | undefined>;

export type Translate = (key: MessageKey, values?: MessageValues) => string;

export interface LocalizedMessage {
  key: MessageKey;
  values?: MessageValues;
}

const ruMessages: Messages = {
  ...ruCommon,
  ...ruAuth,
  ...ruFriends,
  ...ruGame,
  ...ruHistory,
  ...ruHome,
  ...ruProfile,
  ...ruRating,
};

const loaders: Record<Locale, () => Promise<Messages>> = {
  ru: async () => ruMessages,
  en: async () => {
    const [common, auth, friends, game, history, home, profile, rating] = await Promise.all([
      import('../locales/en/common.json'),
      import('../locales/en/auth.json'),
      import('../locales/en/friends.json'),
      import('../locales/en/game.json'),
      import('../locales/en/history.json'),
      import('../locales/en/home.json'),
      import('../locales/en/profile.json'),
      import('../locales/en/rating.json'),
    ]);

    return {
      ...((common.default as Messages) ?? (common as unknown as Messages)),
      ...((auth.default as Messages) ?? (auth as unknown as Messages)),
      ...((friends.default as Messages) ?? (friends as unknown as Messages)),
      ...((game.default as Messages) ?? (game as unknown as Messages)),
      ...((history.default as Messages) ?? (history as unknown as Messages)),
      ...((home.default as Messages) ?? (home as unknown as Messages)),
      ...((profile.default as Messages) ?? (profile as unknown as Messages)),
      ...((rating.default as Messages) ?? (rating as unknown as Messages)),
    };
  },
};

export async function loadMessages(locale: Locale): Promise<Messages> {
  return loaders[locale]();
}

export function getFallbackMessages(): Messages {
  return ruMessages;
}
