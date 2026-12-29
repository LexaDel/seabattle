import type { BattleShipGameView } from '@/widgets/battleship';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';
import { LocalBattleGame } from './LocalBattleGame';

const mockGameView: BattleShipGameView = {
  status: 'IN_PROGRESS',
  currentTurnPlayerId: 'Alice',
  winnerId: null,
  players: [
    { id: 'Alice', name: 'Alice', kills: 0, misses: 0 },
    { id: 'computer', name: 'computer', kills: 0, misses: 0, isPC: true },
  ],
  ownField: [],
  enemyField: [],
};

const mockOnShot = vi.fn();
const mockOnBack = vi.fn();

vi.mock('../../model/useLocalBattleShip', () => ({
  useLocalBattleShip: vi.fn(() => ({ gameView: mockGameView, onShot: mockOnShot })),
}));

vi.mock('@/widgets/battleship', async () => {
  const model = await vi.importActual<typeof import('@/widgets/battleship/model')>('@/widgets/battleship/model');
  return {
    ...model,
    BattleShip: (props: { gameView: BattleShipGameView; onShot?: () => void; onBack?: () => void }) => (
      <div data-testid="battle-ship-mock">
        {props.gameView.players.map((player) => player.name).join(',')}
        <button type="button" onClick={props.onBack}>
          В меню
        </button>
      </div>
    ),
  };
});

describe('LocalBattleGame', () => {
  it('renders BattleShip with the game view, shot handler and back handler', async () => {
    const user = userEvent.setup();
    render(<LocalBattleGame players={['Alice']} onBack={mockOnBack} />);

    expect(screen.getByTestId('battle-ship-mock').textContent).toContain('Alice');
    expect(useLocalBattleShip).toHaveBeenCalledWith(['Alice'], 'user_pc', undefined, undefined);

    await user.click(screen.getByRole('button', { name: 'В меню' }));
    expect(mockOnBack).toHaveBeenCalledTimes(1);
  });

  it('passes selected difficulty to local game setup', () => {
    render(<LocalBattleGame players={['Alice']} difficulty="hard" onBack={mockOnBack} />);

    expect(useLocalBattleShip).toHaveBeenCalledWith(['Alice'], 'user_pc', 'hard', undefined);
  });
});
