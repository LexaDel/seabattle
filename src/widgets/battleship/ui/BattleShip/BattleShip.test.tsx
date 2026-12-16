import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { calculateCoordinate, GAME_MODE, GAME_OVER, ply, STEP_TIME } from '../../../../entities/game';
import { BattleShip } from './BattleShip';

vi.mock('../../../../entities/game', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../entities/game')>();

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

  it('renders both players and a 10x10 field', () => {
    render(<BattleShip players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(document.querySelectorAll('.row')).toHaveLength(10);
    expect(document.querySelectorAll('.cell')).toHaveLength(100);
  });

  it('applies a shot and passes the turn to the next player', () => {
    render(<BattleShip players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);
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
    plyMock.mockImplementationOnce((cell, player) => ({
      gameState: GAME_OVER,
      message: 'Игра окончена',
      player,
      winner: player.name,
    }));
    render(<BattleShip players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} />);

    fireEvent.click(document.querySelector('.cell') as HTMLElement);

    expect(screen.getByText('Игра окончена')).toBeTruthy();
    expect(screen.getByText('Победил Alice')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(plyMock).toHaveBeenCalledTimes(1);
  });

  it('lets the computer shoot after the turn passes to it', () => {
    calculateCoordinateMock.mockReturnValue({ x: 2, y: 3 });
    plyMock.mockImplementation((cell, player, currentGameState) => ({
      gameState: currentGameState === 'Alice' ? 'computer' : 'Alice',
      message: 'Попал',
      player,
      winner: '',
    }));
    render(<BattleShip players={['Alice']} gameMode={GAME_MODE.USER_VS_PC} />);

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
