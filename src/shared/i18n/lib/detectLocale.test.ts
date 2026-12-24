import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE } from '../config';
import { detectSystemLocale } from './detectLocale';

describe('detectSystemLocale', () => {
  it('returns ru for Russian tags', () => {
    expect(detectSystemLocale(['ru-RU'])).toBe('ru');
    expect(detectSystemLocale(['ru'])).toBe('ru');
  });

  it('returns en for English tags', () => {
    expect(detectSystemLocale(['en-US'])).toBe('en');
    expect(detectSystemLocale(['en-GB'])).toBe('en');
  });

  it('picks the first supported locale from candidates', () => {
    expect(detectSystemLocale(['fr-FR', 'en-US', 'ru-RU'])).toBe('en');
  });

  it('falls back to default locale for unsupported input', () => {
    expect(detectSystemLocale(['fr-FR', 'de-DE'])).toBe(DEFAULT_LOCALE);
  });

  it('uses browser languages when explicit list is empty', () => {
    const original = window.navigator.languages;
    Object.defineProperty(window.navigator, 'languages', { value: ['ru-RU'], configurable: true });
    expect(detectSystemLocale([])).toBe('ru');
    Object.defineProperty(window.navigator, 'languages', { value: original, configurable: true });
  });
});
