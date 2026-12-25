import type { RowView } from '@/entities/field';

import { describe, expect, it } from 'vitest';

import type { BattleShipGameView, BattleShipPlayerView } from './types';

import { getGameOverSummary } from './getGameOverSummary';

const messages: Record<string, string> = {
  'game.gameOver.stat.hits': 'Попаданий',
  'game.gameOver.stat.misses': 'Промахов',
  'game.gameOver.stat.accuracy': 'Точность',
  'game.gameOver.stat.sunk': 'Потоплено',
};

const t = (key: string) => messages[key] ?? key;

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

const player = (
  overrides: Partial<BattleShipPlayerView> & Pick<BattleShipPlayerView, 'id' | 'name'>,
): BattleShipPlayerView => ({
  kills: 0,
  misses: 0,
  ...overrides,
});

const makeOnlineView = (overrides: Partial<BattleShipGameView> = {}): BattleShipGameView => ({
  status: 'FINISHED',
  currentTurnPlayerId: null,
  winnerId: 'user-1',
  players: [
    player({ id: 'user-1', name: 'Alice', kills: 2, misses: 3 }),
    player({ id: 'user-2', name: 'Bob', kills: 1, misses: 0 }),
  ],
  ownField: emptyField(),
  enemyField: fieldWithStates(['hit', 'hit', 'sunk', 'miss']),
  ...overrides,
});

const makeLocalView = (
  players: BattleShipPlayerView[],
  winnerId: string | null,
  ownField: RowView[] = emptyField(),
  enemyField: RowView[] = emptyField(),
): BattleShipGameView => ({
  status: 'FINISHED',
  currentTurnPlayerId: null,
  winnerId,
  players,
  ownField,
  enemyField,
});

describe('getGameOverSummary', () => {
  it('shows victory relative to the online current user with real stats', () => {
    const summary = getGameOverSummary(makeOnlineView(), 'user-1', t);

    expect(summary).toEqual({
      outcome: 'win',
      hasWinner: true,
      winnerName: 'Alice',
      stats: [
        { label: 'Попаданий', value: 3 },
        { label: 'Промахов', value: 3 },
        { label: 'Точность', value: '50%' },
        { label: 'Потоплено', value: 2 },
      ],
    });
  });

  it('shows defeat relative to the online current user', () => {
    const summary = getGameOverSummary(makeOnlineView({ status: 'FORFEITED', winnerId: 'user-2' }), 'user-1', t);

    expect(summary.outcome).toBe('loss');
    expect(summary.hasWinner).toBe(true);
    expect(summary.winnerName).toBe('Bob');
    expect(summary.stats).toEqual([
      { label: 'Попаданий', value: 3 },
      { label: 'Промахов', value: 3 },
      { label: 'Точность', value: '50%' },
      { label: 'Потоплено', value: 2 },
    ]);
  });

  it('treats a terminal game without a winner as neutral, not a loss', () => {
    const summary = getGameOverSummary(
      makeOnlineView({
        winnerId: null,
        ownField: fieldWithStates(['hit']),
        enemyField: fieldWithStates(['miss']),
        players: [
          player({ id: 'user-1', name: 'Alice', kills: 0, misses: 1 }),
          player({ id: 'user-2', name: 'Bob', kills: 1, misses: 0 }),
        ],
      }),
      'user-1',
      t,
    );

    expect(summary).toEqual({
      outcome: 'neutral',
      hasWinner: false,
      stats: [
        { label: 'Попаданий', value: 0 },
        { label: 'Промахов', value: 1 },
        { label: 'Точность', value: '0%' },
        { label: 'Потоплено', value: 0 },
      ],
    });
  });

  it('shows neutral result and winner name for an unknown online perspective', () => {
    const summary = getGameOverSummary(makeOnlineView({ winnerId: 'user-2' }), 'user-9', t);

    expect(summary).toEqual({
      outcome: 'neutral',
      hasWinner: true,
      winnerName: 'Bob',
      stats: [],
    });
  });

  it('shows neutral result when online perspective is missing', () => {
    const summary = getGameOverSummary(makeOnlineView({ winnerId: 'user-2' }), undefined, t);

    expect(summary.outcome).toBe('neutral');
    expect(summary.winnerName).toBe('Bob');
    expect(summary.stats).toEqual([]);
  });

  it('uses the human player perspective for local user versus computer victory', () => {
    const summary = getGameOverSummary(
      makeLocalView(
        [
          player({
            id: 'Alice',
            name: 'Alice',
            kills: 2,
            misses: 1,
          }),
          player({ id: 'computer', name: 'computer', isPC: true, kills: 0, misses: 4 }),
        ],
        'Alice',
        emptyField(),
        fieldWithStates(['hit', 'hit', 'miss']),
      ),
      undefined,
      t,
    );

    expect(summary).toEqual({
      outcome: 'win',
      hasWinner: true,
      winnerName: 'Alice',
      stats: [
        { label: 'Попаданий', value: 2 },
        { label: 'Промахов', value: 1 },
        { label: 'Точность', value: '67%' },
        { label: 'Потоплено', value: 2 },
      ],
    });
  });

  it('uses the human player perspective for local user versus computer defeat', () => {
    const summary = getGameOverSummary(
      makeLocalView(
        [
          player({
            id: 'Alice',
            name: 'Alice',
            kills: 0,
            misses: 1,
          }),
          player({ id: 'computer', name: 'computer', isPC: true, kills: 10, misses: 2 }),
        ],
        'computer',
        emptyField(),
        fieldWithStates(['miss']),
      ),
      undefined,
      t,
    );

    expect(summary.outcome).toBe('loss');
    expect(summary.winnerName).toBe('computer');
    expect(summary.stats).toEqual([
      { label: 'Попаданий', value: 0 },
      { label: 'Промахов', value: 1 },
      { label: 'Точность', value: '0%' },
      { label: 'Потоплено', value: 0 },
    ]);
  });

  it('shows neutral result with the winner name for local user versus user', () => {
    const summary = getGameOverSummary(
      makeLocalView(
        [
          player({ id: 'Alice', name: 'Alice', kills: 0, misses: 0 }),
          player({ id: 'Bob', name: 'Bob', kills: 10, misses: 2 }),
        ],
        'Bob',
      ),
      undefined,
      t,
    );

    expect(summary).toEqual({
      outcome: 'neutral',
      hasWinner: true,
      winnerName: 'Bob',
      stats: [],
    });
  });

  it('does not guess a win, loss, winner name or stats when player ids are ambiguous', () => {
    const summary = getGameOverSummary(
      makeLocalView(
        [
          player({ id: 'computer', name: 'computer', kills: 1 }),
          player({ id: 'computer', name: 'computer', isPC: true, kills: 1 }),
        ],
        'computer',
      ),
      undefined,
      t,
    );

    expect(summary).toEqual({
      outcome: 'neutral',
      hasWinner: true,
      stats: [],
    });
  });

  it('does not guess online outcome or stats when perspective id is duplicated', () => {
    const summary = getGameOverSummary(
      makeOnlineView({
        winnerId: 'user-1',
        players: [
          player({ id: 'user-1', name: 'Alice', kills: 2, misses: 1 }),
          player({ id: 'user-1', name: 'Bob', kills: 1, misses: 0 }),
        ],
      }),
      'user-1',
      t,
    );

    expect(summary).toEqual({
      outcome: 'neutral',
      hasWinner: true,
      stats: [],
    });
  });

  it('shows zero accuracy when there were misses but no hits for local user versus computer', () => {
    const summary = getGameOverSummary(
      makeLocalView(
        [
          player({ id: 'Alice', name: 'Alice', kills: 1, misses: 4 }),
          player({ id: 'computer', name: 'computer', isPC: true }),
        ],
        'Alice',
      ),
      undefined,
      t,
    );

    expect(summary.stats).toEqual([
      { label: 'Попаданий', value: 0 },
      { label: 'Промахов', value: 4 },
      { label: 'Точность', value: '0%' },
      { label: 'Потоплено', value: 1 },
    ]);
  });

  it('hides accuracy when there were no shots', () => {
    const summary = getGameOverSummary(
      makeOnlineView({
        players: [player({ id: 'user-1', name: 'Alice' }), player({ id: 'user-2', name: 'Bob' })],
        enemyField: emptyField(),
      }),
      'user-1',
      t,
    );

    expect(summary.stats).toEqual([
      { label: 'Попаданий', value: 0 },
      { label: 'Промахов', value: 0 },
      { label: 'Потоплено', value: 0 },
    ]);
  });
});
