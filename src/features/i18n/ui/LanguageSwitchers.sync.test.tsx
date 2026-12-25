import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DesktopLanguageSwitcher } from './DesktopLanguageSwitcher';
import { MobileLanguageSwitcher } from './MobileLanguageSwitcher';

const state = {
  locale: 'ru' as 'ru' | 'en',
  preference: 'ru' as 'ru' | 'en',
};

const setPreference = vi.fn((next: 'ru' | 'en') => {
  state.locale = next;
  state.preference = next;
});

vi.mock('@/shared/i18n', () => ({
  LOCALES: ['ru', 'en'],
  LOCALE_LABELS: { ru: 'Русский', en: 'English' },
  useI18n: () => ({
    locale: state.locale,
    preference: state.preference,
    setPreference,
  }),
  useTranslation: () => (key: string) => {
    const messages: Record<string, string> = {
      'menu.section.language': 'Язык',
      'language.label': 'Язык интерфейса',
      'common.close': 'Закрыть',
    };

    return messages[key] ?? key;
  },
}));

describe('Language switchers sync', () => {
  it('uses shared i18n state between desktop and mobile switchers', async () => {
    const user = userEvent.setup();
    state.locale = 'ru';
    state.preference = 'ru';
    setPreference.mockClear();

    const { rerender } = render(
      <>
        <DesktopLanguageSwitcher />
        <MobileLanguageSwitcher />
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'RU' }));
    await user.click(screen.getByRole('menuitemradio', { name: /English/ }));

    expect(setPreference).toHaveBeenCalledWith('en');

    rerender(
      <>
        <DesktopLanguageSwitcher />
        <MobileLanguageSwitcher />
      </>,
    );

    expect(screen.getByRole('button', { name: 'EN' })).not.toBeNull();
    expect(screen.getByRole('button', { name: /Язык/ }).textContent).toContain('English');
  });
});
