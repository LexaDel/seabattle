import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Input } from './Input';

describe('Input', () => {
  it('renders an input with passed props', () => {
    render(<Input name="email" placeholder="Email" />);

    const input = screen.getByPlaceholderText('Email');

    expect(input.tagName).toBe('INPUT');
    expect(input.getAttribute('name')).toBe('email');
    expect(input.className).toContain('ui-input');
  });

  it('renders label and associates it with the input', () => {
    render(<Input id="email" label="Email" name="email" />);

    const input = screen.getByLabelText('Email');

    expect(input.getAttribute('id')).toBe('email');
    expect(screen.getByText('Email').className).toContain('ui-field-label');
    expect(input.closest('.ui-field')).toBeTruthy();
    expect(input.closest('label')?.className).toContain('ui-field__label');
  });

  it('renders error and hides hint when error is present', () => {
    render(<Input label="Пароль" hint="Минимум 8 символов" error="Слишком короткий пароль" />);

    expect(screen.queryByText('Минимум 8 символов')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Слишком короткий пароль');
    expect(screen.getByLabelText(/Пароль/).className).toContain('ui-input--error');
  });

  it('links hint and error with aria-describedby and sets aria-invalid', () => {
    const { rerender } = render(<Input id="password" label="Пароль" hint="Минимум 8 символов" />);

    const input = screen.getByLabelText('Пароль');
    const hint = screen.getByText('Минимум 8 символов');

    expect(hint.getAttribute('id')).toBe('password-hint');
    expect(input.getAttribute('aria-describedby')).toBe('password-hint');
    expect(input.getAttribute('aria-invalid')).toBeNull();

    rerender(<Input id="password" label="Пароль" hint="Минимум 8 символов" error="Слишком короткий пароль" />);

    const error = screen.getByRole('alert');
    expect(error.getAttribute('id')).toBe('password-error');
    expect(screen.getByLabelText('Пароль').getAttribute('aria-describedby')).toBe('password-error');
    expect(screen.getByLabelText('Пароль').getAttribute('aria-invalid')).toBe('true');
  });

  it('renders error without label inside a field wrapper', () => {
    render(<Input aria-label="Имя" error="Поле обязательно" />);

    expect(screen.getByRole('alert').textContent).toBe('Поле обязательно');
    expect(screen.getByLabelText('Имя').closest('.ui-field')).toBeTruthy();
  });

  it('supports disabled and keyboard focus/typing', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Input aria-label="Имя" onChange={onChange} />);

    const input = screen.getByLabelText('Имя');
    await userEvent.tab();
    expect(document.activeElement).toBe(input);

    await userEvent.type(input, 'A');
    expect(onChange).toHaveBeenCalled();

    rerender(<Input aria-label="Имя" disabled onChange={onChange} />);
    expect((screen.getByLabelText('Имя') as HTMLInputElement).disabled).toBe(true);
  });

  it('merges custom className and forwards ref', async () => {
    const ref = createRef<HTMLInputElement>();

    render(<Input ref={ref} aria-label="Имя" className="custom-input" />);

    const input = screen.getByLabelText('Имя');

    expect(input.className).toContain('ui-input');
    expect(input.className).toContain('custom-input');
    expect(ref.current).toBe(input);
  });

  it('applies the code variant', () => {
    render(<Input aria-label="Код комнаты" variant="code" />);

    expect(screen.getByLabelText('Код комнаты').className).toContain('ui-input--code');
  });
});
