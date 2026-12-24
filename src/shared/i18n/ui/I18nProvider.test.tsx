import type { FC } from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LOCALE_STORAGE_KEY } from '../config';
import { useTranslation } from '../lib/useTranslation';
import { I18nProvider, useI18n } from './I18nProvider';

const Probe: FC = () => {
  const t = useTranslation();
  const { locale, preference, setPreference } = useI18n();
  const [clicks, setClicks] = useState(0);

  return (
    <div>
      <div data-testid="locale">{locale}</div>
      <div data-testid="preference">{preference}</div>
      <div data-testid="brand">{t('app.brand')}</div>
      <div data-testid="clicks">{clicks}</div>
      <button type="button" onClick={() => setClicks((v) => v + 1)}>
        count
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        en
      </button>
      <button type="button" onClick={() => setPreference('ru')}>
        ru
      </button>
      <button type="button" onClick={() => setPreference('system')}>
        system
      </button>
    </div>
  );
};

describe('I18nProvider', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    document.documentElement.lang = 'ru';
  });

  it('selects system locale from browser language', async () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US', 'en']);

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('brand').textContent).toBe('Battleship');
    });
    expect(screen.getByTestId('locale').textContent).toBe('en');
    expect(screen.getByTestId('preference').textContent).toBe('system');
    expect(document.documentElement.lang).toBe('en');
  });

  it('falls back to ru for unsupported system locale', async () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fr-FR']);

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('locale').textContent).toBe('ru');
    });
    expect(screen.getByTestId('brand').textContent).toBe('Морской бой');
  });

  it('switches locale without remounting children and persists preference', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'ru');

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'count' }));
    expect(screen.getByTestId('clicks').textContent).toBe('1');

    await user.click(screen.getByRole('button', { name: 'en' }));

    await waitFor(() => {
      expect(screen.getByTestId('brand').textContent).toBe('Battleship');
    });
    expect(screen.getByTestId('locale').textContent).toBe('en');
    expect(screen.getByTestId('clicks').textContent).toBe('1');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');

    await user.click(screen.getByRole('button', { name: 'system' }));
    expect(screen.getByTestId('preference').textContent).toBe('system');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('system');
  });
});
