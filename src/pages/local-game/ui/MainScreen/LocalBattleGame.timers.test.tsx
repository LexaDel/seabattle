import type { BattleShipGameView } from '@/widgets/battleship';
import type { PreparedPlacement } from '@seabattle/game-core';

import { createField, createRandom, createShips, fillRandom, listOfShip, STEP_TIME } from '@seabattle/game-core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocalBattleGame } from './LocalBattleGame';

const noop = vi.fn();

function createPlacementWithEmptyCorner(startSeed: number): PreparedPlacement {
  for (let seed = startSeed; seed < startSeed + 1000; seed++) {
    const field = createField(10);
    const ships = createShips(listOfShip);
    fillRandom(field, ships, createRandom(seed));
    if (field[0].cells[0].ship === -1) {
      return { field, ships };
    }
  }
  throw new Error('Failed to generate placement with empty (0,0)');
}

vi.mock('@/widgets/battleship', async () => {
  const model = await vi.importActual<typeof import('@/widgets/battleship/model')>('@/widgets/battleship/model');

  return {
    ...model,
    BattleShip: ({ gameView, onShot }: { gameView: BattleShipGameView; onShot?: (x: number, y: number) => void }) => {
      const handleShot = () => onShot?.(0, 0);
      return (
        <div>
          <div data-testid="current-turn">{gameView.currentTurnPlayerId}</div>
          <button type="button" onClick={handleShot}>
            Выстрел
          </button>
        </div>
      );
    },
  };
});

describe('LocalBattleGame handoff timers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not run turn timers or change the active player while handoff is open', () => {
    const player1Placement = createPlacementWithEmptyCorner(1);
    const player2Placement = createPlacementWithEmptyCorner(1001);
    render(
      <LocalBattleGame
        players={['Alice', 'Bob']}
        placements={{ player1: player1Placement, player2: player2Placement }}
        onBack={noop}
      />,
    );

    expect(screen.getByRole('button', { name: 'Я Alice, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME * 2);
    });

    expect(screen.getByRole('button', { name: 'Я Alice, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Я Alice, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Alice');

    fireEvent.click(screen.getByRole('button', { name: 'Выстрел' }));
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByRole('button', { name: 'Я Bob, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME * 4);
    });

    expect(screen.getByRole('button', { name: 'Я Bob, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Я Bob, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Bob');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps player order after each handoff confirmation', () => {
    const player1Placement = createPlacementWithEmptyCorner(2001);
    const player2Placement = createPlacementWithEmptyCorner(3001);
    render(
      <LocalBattleGame
        players={['Alice', 'Bob']}
        placements={{ player1: player1Placement, player2: player2Placement }}
        onBack={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Я Alice, мой ход' }));
    fireEvent.click(screen.getByRole('button', { name: 'Выстрел' }));

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByRole('button', { name: 'Я Bob, мой ход' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Я Bob, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Bob');

    fireEvent.click(screen.getByRole('button', { name: 'Выстрел' }));

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByRole('button', { name: 'Я Alice, мой ход' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Я Alice, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Alice');
    expect(screen.getByRole('button', { name: 'Выстрел' })).toBeTruthy();
  });
});
