import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { App } from './App';

describe('App', () => {
  it('shows the main menu first', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Морской бой' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Локальная игра/ })).toBeTruthy();
  });

  it('opens the local game setup and returns to the main menu', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Локальная игра/ }));
    expect(screen.getByText('Выберите количество игроков')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /На главную/ }));
    expect(screen.getByRole('heading', { name: 'Морской бой' })).toBeTruthy();
  });

  it('opens the auth placeholder and returns to the main menu', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Войти / Зарегистрироваться' }));
    expect(screen.getByRole('heading', { name: 'Вход и регистрация' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'На главную' }));
    expect(screen.getByRole('heading', { name: 'Морской бой' })).toBeTruthy();
  });
});
