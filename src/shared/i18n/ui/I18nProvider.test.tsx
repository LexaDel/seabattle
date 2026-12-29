import type { FC } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  const handleCount = () => setClicks((v) => v + 1);
  const handleEn = () => setPreference('en');
  const handleRu = () => setPreference('ru');
  const handleSystem = () => setPreference('system');

  return (
    <div>
      <div data-testid="locale">{locale}</div>
      <div data-testid="preference">{preference}</div>
      <div data-testid="brand">{t('app.brand')}</div>
      <div data-testid="clicks">{clicks}</div>
      <button type="button" onClick={handleCount}>
        count
      </button>
      <button type="button" onClick={handleEn}>
        en
      </button>
      <button type="button" onClick={handleRu}>
        ru
      </button>
      <button type="button" onClick={handleSystem}>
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
    document.title = '';
  });

  it('selects system locale from browser language', async () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US', 'en']);

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId('i18n-loading')).toBeTruthy();
    expect(screen.queryByTestId('brand')).toBeNull();

    await waitFor(() => {
      expect(screen.getByTestId('brand').textContent).toBe('Battleship');
    });
    expect(screen.getByTestId('locale').textContent).toBe('en');
    expect(screen.getByTestId('preference').textContent).toBe('system');
    expect(document.documentElement.lang).toBe('en');
  });

  it('shows loading state for initial en instead of flashing ru messages', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en');

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId('i18n-loading')).toBeTruthy();
    expect(screen.queryByText('Морской бой')).toBeNull();

    await waitFor(() => {
      expect(screen.getByTestId('brand').textContent).toBe('Battleship');
    });
    expect(screen.getByTestId('locale').textContent).toBe('en');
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

  it('updates locale and messages atomically after switching', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'ru');

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId('locale').textContent).toBe('ru');
    expect(screen.getByTestId('brand').textContent).toBe('Морской бой');

    fireEvent.click(screen.getByRole('button', { name: 'en' }));

    // Preference is saved immediately, but locale/messages switch together once en is loaded.
    expect(screen.getByTestId('preference').textContent).toBe('en');
    expect(screen.getByTestId('locale').textContent).toBe('ru');
    expect(screen.getByTestId('brand').textContent).toBe('Морской бой');
    expect(document.documentElement.lang).toBe('ru');

    await waitFor(() => {
      expect(screen.getByTestId('brand').textContent).toBe('Battleship');
    });
    expect(screen.getByTestId('locale').textContent).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('ignores stale locale loads when the preference changes again', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'ru');

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'en' }));
    fireEvent.click(screen.getByRole('button', { name: 'ru' }));

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('locale').textContent).toBe('ru');
    expect(screen.getByTestId('brand').textContent).toBe('Морской бой');
    expect(screen.getByTestId('preference').textContent).toBe('ru');
  });
});
