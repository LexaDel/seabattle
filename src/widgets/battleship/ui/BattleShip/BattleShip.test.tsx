import type { FC } from 'react';

import { calculateCoordinate, GAME_MODE, GAME_OVER, ply, STEP_TIME } from '@seabattle/game-core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLocalBattleShip } from '../../../../pages/local-game/model/useLocalBattleShip';
import { BattleShip } from './BattleShip';

const LocalBattle: FC<{ players: string[]; gameMode: string; onBack?: () => void }> = ({
  players,
  gameMode,
  onBack,
}) => {
  const { gameView, onShot } = useLocalBattleShip(players, gameMode);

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

  it('reserves the turn indicator width for the longest player label', () => {
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);

    expect(document.querySelector('.turn-label__sizer')?.textContent).toBe('Ход: Alice');
    expect(document.querySelector('.turn-label__current')?.textContent).toBe('Ход: Alice');
  });

  it('renders both players and a 10x10 field', () => {
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);

    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bob').length).toBeGreaterThan(0);
    expect(document.querySelector('.battle-players-bar')?.textContent).toContain('Alice');
    expect(document.querySelector('.battle-players-bar')?.textContent).toContain('Bob');
    expect(document.querySelectorAll('.row')).toHaveLength(10);
    expect(document.querySelectorAll('.cell')).toHaveLength(100);

    const statusBar = document.querySelector('.battle-status-bar') as HTMLElement;
    expect(statusBar.textContent).toContain('Попаданий: 0');
    expect(statusBar.textContent).toContain('Промахов: 0');
    expect(statusBar.textContent).not.toContain('Точность');
  });

  it('applies a shot and passes the turn to the next player', () => {
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);
    const firstCell = document.querySelector('.cell') as HTMLElement;

    fireEvent.click(firstCell);

    expect(plyMock).toHaveBeenCalledTimes(1);
    expect(plyMock.mock.calls[0][0]).toMatchObject({ x: 0, y: 0 });
    expect(plyMock.mock.calls[0][1].name).toBe('Alice');
    expect(plyMock.mock.calls[0][2]).toBe('Alice');

    fireEvent.click(firstCell);
    expect(plyMock).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    fireEvent.click(document.querySelector('.cell') as HTMLElement);

    expect(plyMock).toHaveBeenCalledTimes(2);
    expect(plyMock.mock.calls[1][1].name).toBe('Bob');
    expect(plyMock.mock.calls[1][2]).toBe('Bob');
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

    fireEvent.click(document.querySelector('.cell') as HTMLElement);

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

    fireEvent.click(document.querySelector('.cell') as HTMLElement);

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
    expect(dialog.textContent).toContain('Убито: 0');
    expect(dialog.textContent).toContain('Промахов: 0');
    expect(dialog.textContent).toContain('Кораблей осталось');
    expect(dialog.textContent).toContain('Попаданий: 0');
    expect(dialog.textContent).not.toContain('Точность');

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
      message: 'Попал',
      player,
      winner: '',
    }));
    render(<LocalBattle players={['Alice']} gameMode={GAME_MODE.USER_VS_PC} />);

    fireEvent.click(document.querySelector('.cell') as HTMLElement);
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
