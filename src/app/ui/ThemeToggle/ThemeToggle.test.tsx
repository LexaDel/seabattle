import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ThemeToggle } from './ThemeToggle';

const STORAGE_KEY = 'mb-theme';

const renderToggle = () =>
  render(
    <I18nTestProvider>
      <ThemeToggle />
    </I18nTestProvider>,
  );

describe('ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders as a switch with the dark theme checked by default', () => {
    renderToggle();

    const switchControl = screen.getByRole('switch', { name: 'Переключить на светлую тему' });

    expect(switchControl.getAttribute('aria-checked')).toBe('true');
    expect(switchControl.textContent).toContain('Светлая тема');
  });

  it('switches to light theme and updates checked state on click', async () => {
    renderToggle();

    const switchControl = screen.getByRole('switch', { name: 'Переключить на светлую тему' });

    await userEvent.click(switchControl);

    expect(switchControl.getAttribute('aria-checked')).toBe('false');
    expect(switchControl.getAttribute('aria-label')).toBe('Переключить на тёмную тему');
    expect(switchControl.textContent).toContain('Тёмная тема');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  it('switches back to dark theme on second click', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'light');

    renderToggle();

    const switchControl = screen.getByRole('switch', { name: 'Переключить на тёмную тему' });

    await userEvent.click(switchControl);

    expect(switchControl.getAttribute('aria-checked')).toBe('true');
    expect(switchControl.getAttribute('aria-label')).toBe('Переключить на светлую тему');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
  });
});
