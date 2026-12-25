import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { MobileLanguageSwitcher } from './MobileLanguageSwitcher';

const setPreference = vi.fn();

vi.mock('@/shared/i18n', () => ({
  LOCALES: ['ru', 'en'],
  LOCALE_LABELS: { ru: 'Русский', en: 'English' },
  useI18n: () => ({
    locale: 'ru',
    preference: 'ru',
    setPreference,
  }),
  useTranslation: () => (key: string) => {
    const messages: Record<string, string> = {
      'menu.section.language': 'Язык',
      'language.label': 'Язык интерфейса',
      'common.close': 'Закрыть',
      'language.system': 'Системный',
    };

    return messages[key] ?? key;
  },
}));

describe('MobileLanguageSwitcher', () => {
  it('opens bottom sheet and selects locale', async () => {
    const user = userEvent.setup();
    setPreference.mockClear();

    render(<MobileLanguageSwitcher />);

    await user.click(screen.getByRole('button', { name: /Язык/ }));
    expect(screen.getByRole('dialog')).not.toBeNull();

    await user.click(screen.getByRole('radio', { name: /English/ }));

    expect(setPreference).toHaveBeenCalledWith('en');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
