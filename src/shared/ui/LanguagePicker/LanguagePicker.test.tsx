import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LanguagePicker } from './LanguagePicker';

const noop = vi.fn();

const LOCALES = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

describe('LanguagePicker', () => {
  it('renders locales and marks active one', () => {
    render(<LanguagePicker locales={LOCALES} activeLocale="ru" onSelect={noop} variant="popover" />);

    expect(screen.getByRole('menuitemradio', { name: /Русский/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('menuitemradio', { name: /English/ }).getAttribute('aria-checked')).toBe('false');
  });

  it('calls onSelect with locale code', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<LanguagePicker locales={LOCALES} activeLocale="ru" onSelect={onSelect} variant="sheet" />);

    await user.click(screen.getByRole('radio', { name: /English/ }));

    expect(onSelect).toHaveBeenCalledWith('en');
  });
});
