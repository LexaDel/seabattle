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
    expect(input.closest('label')?.className).toContain('ui-field');
  });

  it('renders error and hides hint when error is present', () => {
    render(<Input label="Пароль" hint="Минимум 8 символов" error="Слишком короткий пароль" />);

    expect(screen.queryByText('Минимум 8 символов')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Слишком короткий пароль');
    expect(screen.getByLabelText(/Пароль/).className).toContain('ui-input--error');
  });

  it('renders error without label inside a field wrapper', () => {
    render(<Input aria-label="Код" error="Нужен код" />);

    expect(screen.getByRole('alert').textContent).toBe('Нужен код');
    expect(screen.getByLabelText('Код').closest('.ui-field')).toBeTruthy();
  });

  it('merges custom className', () => {
    render(<Input aria-label="Код" className="custom-input" />);

    const input = screen.getByLabelText('Код');

    expect(input.className).toContain('ui-input');
    expect(input.className).toContain('custom-input');
  });

  it('forwards ref and handles change', async () => {
    const ref = createRef<HTMLInputElement>();
    const onChange = vi.fn();

    render(<Input ref={ref} aria-label="Имя" onChange={onChange} />);

    const input = screen.getByLabelText('Имя');
    await userEvent.type(input, 'A');

    expect(ref.current).toBe(input);
    expect(onChange).toHaveBeenCalled();
  });
});
