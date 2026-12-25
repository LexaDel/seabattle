import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE } from '../config';
import { detectSystemLocale } from './detectLocale';

function mockBrowserLanguages(languages: readonly string[] | undefined, language = 'ru-RU'): () => void {
  const originalLanguages = Object.getOwnPropertyDescriptor(window.navigator, 'languages');
  const originalLanguage = Object.getOwnPropertyDescriptor(window.navigator, 'language');
  Object.defineProperty(window.navigator, 'languages', { value: languages, configurable: true });
  Object.defineProperty(window.navigator, 'language', { value: language, configurable: true });

  return () => {
    if (originalLanguages === undefined) {
      delete (window.navigator as { languages?: unknown }).languages;
    } else {
      Object.defineProperty(window.navigator, 'languages', originalLanguages);
    }
    if (originalLanguage === undefined) {
      delete (window.navigator as { language?: unknown }).language;
    } else {
      Object.defineProperty(window.navigator, 'language', originalLanguage);
    }
  };
}

describe('detectSystemLocale', () => {
  it('returns ru for Russian tags', () => {
    expect(detectSystemLocale(['ru-RU'])).toBe('ru');
    expect(detectSystemLocale(['ru'])).toBe('ru');
  });

  it('returns en for English tags', () => {
    expect(detectSystemLocale(['en-US'])).toBe('en');
    expect(detectSystemLocale(['en-GB'])).toBe('en');
  });

  it('matches the primary language subtag only', () => {
    expect(detectSystemLocale(['ruru', 'english'])).toBe(DEFAULT_LOCALE);
    expect(detectSystemLocale(['ruru', 'en'])).toBe('en');
  });

  it('picks the first supported locale from candidates', () => {
    expect(detectSystemLocale(['fr-FR', 'en-US', 'ru-RU'])).toBe('en');
  });

  it('falls back to default locale for unsupported input', () => {
    expect(detectSystemLocale(['fr-FR', 'de-DE'])).toBe(DEFAULT_LOCALE);
  });

  it('uses browser languages when explicit list is empty', () => {
    const restore = mockBrowserLanguages(['ru-RU']);

    try {
      expect(detectSystemLocale([])).toBe('ru');
    } finally {
      restore();
    }
  });

  it('falls back to navigator.language when navigator.languages is missing', () => {
    const restore = mockBrowserLanguages(undefined, 'en-US');

    try {
      expect(detectSystemLocale([])).toBe('en');
    } finally {
      restore();
    }
  });
});
