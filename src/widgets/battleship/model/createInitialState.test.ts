import type { PlayerInfo } from '@/entities/player';

import { CELL_STATE } from '@/entities/cell';
import { COMPUTER_NAME, STATUS } from '@/entities/game';
import { createShips, listOfShip } from '@/entities/ship';
import { describe, expect, it, vi } from 'vitest';

import { createInitialState, getPlayerNames } from './createInitialState';

function countOccupiedCells(player: PlayerInfo): number {
  return player.field.reduce((count, row) => count + row.cells.filter((cell) => cell.ship !== -1).length, 0);
}

describe('getPlayerNames', () => {
  it('adds a computer for a single player', () => {
    expect(getPlayerNames(['Alice'])).toEqual(['Alice', COMPUTER_NAME]);
  });

  it('keeps two players unchanged', () => {
    expect(getPlayerNames(['Alice', 'Bob'])).toEqual(['Alice', 'Bob']);
  });

  it('does not mutate the input array', () => {
    const players = ['Alice'];

    getPlayerNames(players);

    expect(players).toEqual(['Alice']);
  });
});

describe('createInitialState', () => {
  it('creates a two-player state with fields and ships', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const state = createInitialState(['Alice', 'Bob']);
    const alice = state.Alice as PlayerInfo;
    const bob = state.Bob as PlayerInfo;

    expect(state.gameState).toBe('Alice');
    expect(state.status).toBe(STATUS.ATTACK);
    expect(state.message).toBeUndefined();
    expect(state.winner).toBeUndefined();

    expect(alice.name).toBe('Alice');
    expect(alice.isPC).toBe(false);
    expect(bob.name).toBe('Bob');
    expect(bob.isPC).toBe(false);

    expect(alice.field).not.toBe(bob.field);
    expect(alice.field).toHaveLength(10);
    expect(bob.field).toHaveLength(10);

    expect(alice.ships.size).toBe(listOfShip.length);
    expect(bob.ships.size).toBe(listOfShip.length);

    expect(countOccupiedCells(alice)).toBe(20);
    expect(countOccupiedCells(bob)).toBe(20);
  });

  it('adds a computer opponent for a single player', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const state = createInitialState(['Alice']);
    const alice = state.Alice as PlayerInfo;
    const computer = state[COMPUTER_NAME] as PlayerInfo;

    expect(state.gameState).toBe('Alice');
    expect(alice.isPC).toBe(false);
    expect(computer.name).toBe(COMPUTER_NAME);
    expect(computer.isPC).toBe(true);
  });

  it('normalizes prepared placement field state so AI sees ships as empty targets', () => {
    const preparedField = (createInitialState(['Alice']).Alice as PlayerInfo).field;
    preparedField.forEach((row) =>
      row.cells.forEach((cell) => {
        if (cell.ship !== -1) {
          cell.state = CELL_STATE.SHIP;
        }
      }),
    );

    const state = createInitialState(['Alice'], undefined, {
      player1: { field: preparedField, ships: createShips(listOfShip) },
    });
    const alice = state.Alice as PlayerInfo;

    const shipCells = alice.field.flatMap((row) => row.cells.filter((cell) => cell.ship !== -1));
    expect(shipCells.length).toBeGreaterThan(0);
    expect(shipCells.every((cell) => cell.state === CELL_STATE.EMPTY)).toBe(true);
  });
});
