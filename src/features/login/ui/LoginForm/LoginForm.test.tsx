import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  it('shows one player form by default', () => {
    render(<LoginForm onLogin={vi.fn()} />);

    expect(screen.getByLabelText('Введите имя игрока 1')).toBeTruthy();
    expect(screen.queryByLabelText('Введите имя игрока 2')).toBeNull();
  });

  it('falls back to the input id when the name is empty', async () => {
    const onLogin = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<LoginForm onLogin={onLogin} />);

    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(onLogin).toHaveBeenCalledWith(true, ['player-1']);
  });

  it('returns the entered player name', async () => {
    const onLogin = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<LoginForm onLogin={onLogin} />);

    await user.type(screen.getByLabelText('Введите имя игрока 1'), 'Alice');
    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(onLogin).toHaveBeenCalledWith(true, ['Alice']);
  });

  it('shows a second form and returns both names for two players', async () => {
    const onLogin = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<LoginForm onLogin={onLogin} />);

    await user.click(screen.getByRole('button', { name: /2 игрока/i }));
    await user.type(screen.getByLabelText('Введите имя игрока 1'), 'Alice');
    await user.type(screen.getByLabelText('Введите имя игрока 2'), 'Bob');
    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(onLogin).toHaveBeenCalledWith(true, ['Alice', 'Bob']);
  });
});
