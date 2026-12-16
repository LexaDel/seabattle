import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { GAME_MODE } from '../../../entities/game';
import { App } from './App';

vi.mock('../../../widgets/battleship', () => ({
  BattleShip: ({ players, gameMode }: { players: string[]; gameMode: string }) => (
    <div data-testid="battle-ship">{`${gameMode}:${players.join(',')}`}</div>
  ),
}));

describe('App', () => {
  it('shows the login form before the game starts', () => {
    render(<App />);

    expect(screen.getByText('Выберите количество игроков')).toBeTruthy();
    expect(screen.queryByTestId('battle-ship')).toBeNull();
  });

  it('starts a game against the computer for one player', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe(`${GAME_MODE.USER_VS_PC}:player-1`);
  });

  it('starts a two-player game', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByRole('combobox'), '2');
    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe(`${GAME_MODE.USER_VS_USER}:player-1,player-2`);
  });
});
