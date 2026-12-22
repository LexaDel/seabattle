import type { BattleShipGameView } from '@/widgets/battleship';

import { APP_PATHS } from '@/app/router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { LOCAL_GAME_MODE } from '../../model';
import { MainScreen } from './MainScreen';

vi.mock('@/widgets/battleship', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/widgets/battleship')>();
  return {
    ...actual,
    BattleShip: ({ gameView, onBack }: { gameView: BattleShipGameView; onBack?: () => void }) => (
      <div>
        <div data-testid="battle-ship">{gameView.players.map((player) => player.name).join(',')}</div>
        {onBack !== undefined && (
          <button type="button" onClick={onBack}>
            В меню
          </button>
        )}
      </div>
    ),
  };
});

function renderScreen(initialMode?: string, onBack = vi.fn()) {
  const state = initialMode !== undefined ? { mode: initialMode } : undefined;

  render(
    <MemoryRouter initialEntries={[{ pathname: APP_PATHS.localGame, state }]}>
      <Routes>
        <Route element={<MainScreen onBack={onBack} />} path={APP_PATHS.localGame} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('MainScreen', () => {
  it('redirects to home when no mode is provided', () => {
    renderScreen();

    expect(screen.queryByText('Выберите уровень сложности')).toBeNull();
    expect(screen.queryByText('Расстановка кораблей')).toBeNull();
  });

  it('starts a game against the computer for one player', async () => {
    const user = userEvent.setup();
    renderScreen(LOCAL_GAME_MODE.VS_COMPUTER);

    expect(screen.getByText('Против компьютера')).toBeTruthy();
    expect(screen.getByText('Выберите уровень сложности')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Средне/ }));

    expect(screen.getByText('Расстановка кораблей')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Начать бой' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe('Player 1,computer');
  });

  it('starts a two-player game', async () => {
    const user = userEvent.setup();
    renderScreen(LOCAL_GAME_MODE.HOT_SEAT);

    expect(screen.getByText('Расстановка кораблей')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Начать бой' }));

    expect(screen.getByRole('heading', { name: 'Передайте устройство' })).toBeTruthy();
    expect(screen.getByText('Player 1 — флот готов')).toBeTruthy();
    expect(screen.getByText('Player 2 — расстановка кораблей')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Я Player 2, начать расстановку' }));

    expect(screen.getByText('Расстановка кораблей')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Начать бой' }));

    expect(screen.getByRole('heading', { name: 'Передайте устройство' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Я Player 1, мой ход' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe('Player 1,Player 2');
  });

  it('returns to the main menu from a local battle', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();

    renderScreen(LOCAL_GAME_MODE.VS_COMPUTER, onBack);

    await user.click(screen.getByRole('button', { name: /Средне/ }));
    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Начать бой' }));
    await user.click(screen.getByRole('button', { name: 'В меню' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
