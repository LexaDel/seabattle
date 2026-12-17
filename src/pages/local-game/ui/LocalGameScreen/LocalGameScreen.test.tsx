import { GAME_MODE } from '@seabattle/game-core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LocalGameScreen } from './LocalGameScreen';

vi.mock('../../../../widgets/battleship', () => ({
  BattleShip: ({ players, gameMode }: { players: string[]; gameMode: string }) => (
    <div data-testid="battle-ship">{`${gameMode}:${players.join(',')}`}</div>
  ),
}));

describe('LocalGameScreen', () => {
  it('returns to the main menu from the setup screen', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<LocalGameScreen onBack={onBack} />);

    expect(screen.getByText('Выберите количество игроков')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /На главную/ }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('starts a game against the computer for one player', async () => {
    const user = userEvent.setup();
    render(<LocalGameScreen onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe(`${GAME_MODE.USER_VS_PC}:player-1`);
  });

  it('starts a two-player game', async () => {
    const user = userEvent.setup();
    render(<LocalGameScreen onBack={vi.fn()} />);

    await user.selectOptions(screen.getByRole('combobox'), '2');
    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe(`${GAME_MODE.USER_VS_USER}:player-1,player-2`);
  });
});
