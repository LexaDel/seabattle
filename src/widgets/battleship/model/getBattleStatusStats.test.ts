import type { RowView } from '@/entities/field';

import { describe, expect, it } from 'vitest';

import type { BattleShipGameView } from './types';

import { countFieldHits, getBattleStatusStats } from './getBattleStatusStats';

const emptyField = (): RowView[] =>
  Array.from({ length: 10 }, (_row, x) => ({
    x,
    cells: Array.from({ length: 10 }, (_cell, y) => ({
      x,
      y,
      state: 'empty',
      ship: -1,
      highlight: false,
    })),
  }));

const fieldWithStates = (states: string[]): RowView[] => {
  const field = emptyField();

  states.forEach((state, index) => {
    const x = Math.floor(index / 10);
    const y = index % 10;
    field[x].cells[y] = { ...field[x].cells[y], state };
  });

  return field;
};

const makeGameView = (overrides: Partial<BattleShipGameView> = {}): BattleShipGameView => ({
  status: 'IN_PROGRESS',
  currentTurnPlayerId: 'user-1',
  winnerId: null,
  players: [
    { id: 'user-1', name: 'Alice', kills: 1, misses: 3 },
    { id: 'user-2', name: 'Bob', kills: 0, misses: 1 },
  ],
  ownField: emptyField(),
  enemyField: emptyField(),
  ...overrides,
});

describe('getBattleStatusStats', () => {
  it('counts hit and sunk cells and calculates accuracy from real misses', () => {
    const enemyField = fieldWithStates(['hit', 'sunk', 'miss', 'hit']);
    const stats = getBattleStatusStats(makeGameView({ enemyField, currentTurnPlayerId: 'user-1' }));

    expect(countFieldHits(enemyField)).toBe(3);
    expect(stats).toEqual({ hits: 3, misses: 3, shots: 6, accuracy: 50 });
  });

  it('returns zero accuracy when misses exist but there are no hits', () => {
    const stats = getBattleStatusStats(makeGameView());

    expect(stats).toEqual({ hits: 0, misses: 3, shots: 3, accuracy: 0 });
  });

  it('hides accuracy when the player has no hits or misses', () => {
    const stats = getBattleStatusStats(
      makeGameView({
        players: [
          { id: 'user-1', name: 'Alice', kills: 0, misses: 0 },
          { id: 'user-2', name: 'Bob', kills: 0, misses: 0 },
        ],
      }),
    );

    expect(stats).toEqual({ hits: 0, misses: 0, shots: 0, accuracy: null });
  });

  it('uses the perspective player and enemy field for online games', () => {
    const stats = getBattleStatusStats(
      makeGameView({
        ownField: fieldWithStates(['hit', 'hit']),
        enemyField: fieldWithStates(['sunk', 'hit', 'miss']),
        currentTurnPlayerId: 'user-2',
      }),
      'user-1',
    );

    expect(stats).toEqual({ hits: 2, misses: 3, shots: 5, accuracy: 40 });
  });

  it('falls back to the first player when perspective is not provided', () => {
    const stats = getBattleStatusStats(
      makeGameView({
        ownField: emptyField(),
        enemyField: fieldWithStates(['hit']),
        currentTurnPlayerId: 'user-2',
      }),
    );

    expect(stats).toEqual({ hits: 1, misses: 3, shots: 4, accuracy: 25 });
  });
});
