import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';
import type { ReactNode } from 'react';

import { useLocalBattleShip } from '@/pages/local-game/model/useLocalBattleShip';
import { I18nTestProvider } from '@/test/authTestUtils';
import {
  calculateCoordinate,
  CELL_STATE,
  createField,
  createShips,
  GAME_MODE,
  GAME_OVER,
  listOfShip,
  ply,
  SIZE_FIELD,
  STEP_TIME,
} from '@seabattle/game-core';
import { act, fireEvent, screen } from '@testing-library/react';
import { render as rtlRender } from '@testing-library/react';
const render = (ui: ReactNode) =>
  rtlRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <I18nTestProvider>{children}</I18nTestProvider>,
  });
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleShip } from './BattleShip';

const LocalBattle: FC<{
  players: string[];
  gameMode: string;
  placements?: { player1?: PreparedPlacement; player2?: PreparedPlacement };
  onBack?: () => void;
}> = ({ players, gameMode, placements, onBack }) => {
  const { gameView, onShot } = useLocalBattleShip(players, gameMode, undefined, placements);

  return <BattleShip gameView={gameView} onShot={onShot} onBack={onBack} />;
};

vi.mock('@seabattle/game-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@seabattle/game-core')>();

  return {
    ...actual,
    calculateCoordinate: vi.fn(),
    highlightRiskCells: vi.fn(),
    ply: vi.fn(),
  };
});

const plyMock = vi.mocked(ply);
const calculateCoordinateMock = vi.mocked(calculateCoordinate);
const getEnemyCell = () => document.querySelector('.board-pair > section:nth-child(2) .cell') as HTMLElement;
const getOwnCell = () => document.querySelector('.board-pair > section:nth-child(1) .cell') as HTMLElement;

function createEmptyPlacement(): PreparedPlacement {
  return { field: createField(SIZE_FIELD), ships: createShips(listOfShip) };
}

describe('BattleShip', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    plyMock.mockImplementation((cell, player, currentGameState) => ({
      gameState: currentGameState === 'Alice' ? 'Bob' : 'Alice',
      message: 'Попал',
      player,
      winner: '',
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders both players and two 10x10 fields', () => {
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);

    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bob').length).toBeGreaterThan(0);
    expect(document.querySelector('.battle-players-bar')?.textContent).toContain('Alice');
    expect(document.querySelector('.battle-players-bar')?.textContent).toContain('Bob');
    expect(document.querySelectorAll('.board')).toHaveLength(2);
    expect(document.querySelectorAll('.row')).toHaveLength(20);
    expect(document.querySelectorAll('.cell')).toHaveLength(200);
    expect(document.querySelector('.board-status')).toBeNull();

    const playerCard = document.querySelector('.player-info-container') as HTMLElement;
    expect(playerCard.textContent).toContain('Попаданий');
    expect(playerCard.textContent).toContain('Промахов');
    expect(playerCard.textContent).toContain('Точность');
    expect(document.querySelector('.battle-status-bar')).toBeNull();
  });

  it('applies a shot and passes the turn to the next player', () => {
    render(
      <LocalBattle
        players={['Alice', 'Bob']}
        gameMode={GAME_MODE.USER_VS_USER}
        placements={{ player1: createEmptyPlacement(), player2: createEmptyPlacement() }}
      />,
    );

    fireEvent.click(getEnemyCell());

    expect(plyMock).toHaveBeenCalledTimes(1);
    expect(plyMock.mock.calls[0][0]).toMatchObject({ x: 0, y: 0 });
    expect(plyMock.mock.calls[0][1].name).toBe('Alice');
    expect(plyMock.mock.calls[0][2]).toBe('Alice');

    fireEvent.click(getEnemyCell());
    expect(plyMock).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    fireEvent.click(getOwnCell());

    expect(plyMock).toHaveBeenCalledTimes(2);
    expect(plyMock.mock.calls[1][1].name).toBe('Bob');
    expect(plyMock.mock.calls[1][2]).toBe('Bob');
  });

  it('ignores clicks on cells that are no longer shootable', () => {
    const enemyField = createField(2);
    enemyField[0].cells[0].state = CELL_STATE.MISS;
    const onShot = vi.fn();
    const { container } = render(
      <BattleShip
        gameView={{
          status: 'IN_PROGRESS',
          currentTurnPlayerId: 'Alice',
          winnerId: null,
          players: [
            { id: 'Alice', name: 'Alice', kills: 0, misses: 1 },
            { id: 'Bob', name: 'Bob', kills: 0, misses: 0 },
          ],
          ownField: createField(2),
          enemyField,
        }}
        onShot={onShot}
        perspectivePlayerId="Alice"
      />,
    );
    const enemyCells = container.querySelectorAll('.board-pair > section:nth-child(2) .cell');

    fireEvent.click(enemyCells[0]);
    expect(onShot).not.toHaveBeenCalled();

    fireEvent.click(enemyCells[1]);
    expect(onShot).toHaveBeenCalledWith(0, 1);
  });

  it('shows the game over screen when the game is finished', () => {
    const onBack = vi.fn();
    plyMock.mockImplementationOnce((cell, player) => ({
      gameState: GAME_OVER,
      message: 'Игра окончена',
      player,
      winner: player.name,
    }));
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} onBack={onBack} />);

    fireEvent.click(getEnemyCell());

    expect(screen.getByRole('dialog', { name: 'Игра окончена' })).toBeTruthy();
    expect(screen.getByText('Победил Alice')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'В меню' }));
    expect(onBack).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(plyMock).toHaveBeenCalledTimes(1);
  });

  it('shows victory relative to the local user against the computer', () => {
    plyMock.mockImplementationOnce((cell, player) => ({
      gameState: GAME_OVER,
      message: 'Игра окончена',
      player,
      winner: player.name,
    }));
    render(<LocalBattle players={['Alice']} gameMode={GAME_MODE.USER_VS_PC} />);

    fireEvent.click(getEnemyCell());

    expect(screen.getByRole('dialog', { name: 'Победа!' })).toBeTruthy();
    expect(screen.getByText('Победил Alice')).toBeTruthy();
    expect(screen.getByText('Попаданий')).toBeTruthy();
    expect(screen.queryByText('Точность')).toBeNull();
  });

  it('opens the stats modal for the selected player from the compact player bar', () => {
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);

    fireEvent.click(screen.getByRole('button', { name: 'Статистика игрока Alice' }));

    let dialog = screen.getByRole('dialog', { name: 'Статистика игрока Alice' });
    expect(dialog.querySelectorAll('.player-info-container')).toHaveLength(1);
    expect(dialog.querySelector('.player-info-container')?.textContent).toContain('Alice');
    expect(dialog.querySelector('.player-info-container')?.textContent).not.toContain('Bob');
    expect(dialog.textContent).toContain('Промахов');
    expect(dialog.textContent).toContain('На плаву: 10 из 10');
    expect(dialog.querySelectorAll('.ship-tray__item')).toHaveLength(4);
    expect(dialog.textContent).not.toContain('Повреждён');
    expect(dialog.textContent).toContain('Попаданий');
    expect(dialog.textContent).toContain('Точность');

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('dialog', { name: 'Статистика игрока Alice' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Статистика игрока Bob' }));
    dialog = screen.getByRole('dialog', { name: 'Статистика игрока Bob' });
    expect(dialog.querySelector('.player-info-container')?.textContent).toContain('Bob');
    expect(dialog.querySelector('.player-info-container')?.textContent).not.toContain('Alice');
  });

  it('lets the computer shoot after the turn passes to it', () => {
    calculateCoordinateMock.mockReturnValue({ x: 2, y: 3 });
    plyMock.mockImplementation((cell, player, currentGameState) => ({
      gameState: currentGameState === 'Alice' ? 'computer' : 'Alice',
      message: 'Промахал',
      player,
      winner: '',
    }));
    render(
      <LocalBattle
        players={['Alice']}
        gameMode={GAME_MODE.USER_VS_PC}
        placements={{ player1: createEmptyPlacement(), player2: createEmptyPlacement() }}
      />,
    );

    fireEvent.click(getEnemyCell());
    expect(plyMock).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });
    expect(calculateCoordinateMock).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(900);
    });

    expect(calculateCoordinateMock).toHaveBeenCalledTimes(1);
    expect(plyMock).toHaveBeenCalledTimes(2);
    expect(plyMock.mock.calls[1][0]).toMatchObject({ x: 2, y: 3 });
    expect(plyMock.mock.calls[1][1].name).toBe('computer');
    expect(plyMock.mock.calls[1][2]).toBe('computer');
  });
});
