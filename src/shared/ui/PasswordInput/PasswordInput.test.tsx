import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';

import { PasswordInput } from './PasswordInput';

describe('PasswordInput', () => {
  it('renders password input with label and toggle button', () => {
    render(<PasswordInput id="password" label="Пароль" />);

    const input = screen.getByLabelText('Пароль');
    const toggle = screen.getByRole('button', { name: 'Показать пароль' });

    expect(input.getAttribute('type')).toBe('password');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('toggles password visibility by click and keyboard', async () => {
    render(<PasswordInput id="password" label="Пароль" />);

    const input = screen.getByLabelText('Пароль');

    await userEvent.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(input.getAttribute('type')).toBe('text');

    const hideToggle = screen.getByRole('button', { name: 'Скрыть пароль' });
    expect(hideToggle.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(hideToggle);

    await userEvent.keyboard('{Enter}');
    expect(input.getAttribute('type')).toBe('password');
  });

  it('shows error, hides hint and links error via aria', () => {
    render(<PasswordInput id="password" label="Пароль" hint="Минимум 8 символов" error="Слишком короткий пароль" />);

    const input = screen.getByLabelText('Пароль');
    const error = screen.getByRole('alert');

    expect(screen.queryByText('Минимум 8 символов')).toBeNull();
    expect(error.getAttribute('id')).toBe('password-error');
    expect(input.getAttribute('aria-describedby')).toBe('password-error');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.className).toContain('ui-input--error');
  });

  it('supports disabled state and forwards ref', () => {
    const ref = createRef<HTMLInputElement>();

    render(<PasswordInput ref={ref} id="password" label="Пароль" disabled />);

    const input = screen.getByLabelText('Пароль') as HTMLInputElement;
    const toggle = screen.getByRole('button', { name: 'Показать пароль' }) as HTMLButtonElement;

    expect(input.disabled).toBe(true);
    expect(toggle.disabled).toBe(true);
    expect(ref.current).toBe(input);
  });
});
