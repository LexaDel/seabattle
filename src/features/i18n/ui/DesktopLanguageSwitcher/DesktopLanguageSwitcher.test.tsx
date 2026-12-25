import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DesktopLanguageSwitcher } from './DesktopLanguageSwitcher';

const setPreference = vi.fn();

vi.mock('@/shared/i18n', () => ({
  LOCALES: ['ru', 'en'],
  LOCALE_LABELS: { ru: 'Русский', en: 'English' },
  useI18n: () => ({
    locale: 'ru',
    preference: 'ru',
    setPreference,
  }),
  useTranslation: () => (key: string) => (key === 'language.system' ? 'Системный' : key),
}));

describe('DesktopLanguageSwitcher', () => {
  it('opens popover and selects locale', async () => {
    const user = userEvent.setup();
    setPreference.mockClear();

    render(<DesktopLanguageSwitcher />);

    const trigger = screen.getByRole('button', { name: 'RU' });
    await user.click(trigger);

    expect(screen.getByRole('menu')).not.toBeNull();

    await user.click(screen.getByRole('menuitemradio', { name: /English/ }));

    expect(setPreference).toHaveBeenCalledWith('en');
  });
});
