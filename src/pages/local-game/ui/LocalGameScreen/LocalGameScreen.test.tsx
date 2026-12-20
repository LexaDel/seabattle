import type { BattleShipGameView } from '@/widgets/battleship';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LocalGameScreen } from './LocalGameScreen';

vi.mock('@/widgets/battleship', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/widgets/battleship')>();
  return {
    ...actual,
    BattleShip: ({
      gameView,
      onBack,
    }: {
      gameView: BattleShipGameView;
      onBack?: () => void;
    }) => (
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

    expect(screen.getByTestId('battle-ship').textContent).toBe('player-1,computer');
  });

  it('starts a two-player game', async () => {
    const user = userEvent.setup();
    render(<LocalGameScreen onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /2 игрока/ }));
    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(screen.getByTestId('battle-ship').textContent).toBe('player-1,player-2');
  });

  it('returns to the main menu from a local battle', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<LocalGameScreen onBack={onBack} />);

    await user.click(screen.getByRole('button', { name: 'Начать игру' }));
    await user.click(screen.getByRole('button', { name: 'В меню' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
