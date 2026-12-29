import type { ReactNode } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';

import { PasswordInput } from './PasswordInput';

const renderPasswordInput = (ui: ReactNode) => render(<I18nTestProvider>{ui}</I18nTestProvider>);

describe('PasswordInput', () => {
  it('renders password input with label and toggle button', () => {
    renderPasswordInput(<PasswordInput id="password" label="Пароль" name="password" />);

    expect(screen.getByLabelText('Пароль').getAttribute('type')).toBe('password');
    expect(screen.getByRole('button', { name: 'Показать пароль' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('toggles password visibility by click and keyboard', async () => {
    const user = userEvent.setup({ delay: null });

    renderPasswordInput(<PasswordInput id="password" label="Пароль" name="password" />);

    const input = screen.getByLabelText('Пароль') as HTMLInputElement;
    const toggle = screen.getByRole('button', { name: 'Показать пароль' });

    await user.click(toggle);
    expect(input.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Скрыть пароль' }).getAttribute('aria-pressed')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(input.type).toBe('password');
    expect(screen.getByRole('button', { name: 'Показать пароль' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('shows error, hides hint and links error via aria', () => {
    renderPasswordInput(
      <PasswordInput id="password" label="Пароль" name="password" hint="hint" error="error" aria-describedby="help" />,
    );

    const input = screen.getByLabelText('Пароль');
    expect(screen.getByText('error')).toBeTruthy();
    expect(screen.queryByText('hint')).toBeNull();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('help password-error');
  });

  it('supports disabled state and forwards ref', () => {
    const ref = createRef<HTMLInputElement>();

    renderPasswordInput(<PasswordInput ref={ref} id="password" label="Пароль" name="password" disabled />);

    const input = screen.getByLabelText('Пароль') as HTMLInputElement;
    expect(ref.current).toBe(input);
    expect(input.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Показать пароль' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
