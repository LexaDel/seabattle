import { ERROR_CODES } from '@seabattle/game-protocol';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MatchBoardSnapshotV1 } from '../../game/liveMatch.js';
import type { ParticipantMapInput } from './model.js';

import { logger } from '../../../logger.js';
import { mapAccuracy } from './mapAccuracy.js';
import { mapDataAvailability } from './mapDataAvailability.js';
import { mapParticipantBlock } from './mapParticipantBlock.js';
import { mapParticipantRating } from './mapParticipantRating.js';
import { mapShipStats } from './mapShipStats.js';
import { parseStoredBoard } from './parseStoredBoard.js';
import { projectOpponentBoard } from './projectOpponentBoard.js';
import { projectOwnBoard } from './projectOwnBoard.js';

function participantInput(overrides: Partial<ParticipantMapInput> = {}): ParticipantMapInput {
  return {
    userId: 'u1',
    result: 'WIN',
    shots: 10,
    hits: 5,
    misses: 5,
    ratingBefore: 1000,
    ratingAfter: 1016,
    ratingDelta: 16,
    hasShots: true,
    hasShipStats: true,
    hasBoards: true,
    hasRating: true,
    user: { displayName: 'Alice' },
    ...overrides,
  };
}

function snapshotFixture(): MatchBoardSnapshotV1 {
  const cells: MatchBoardSnapshotV1['cells'] = [];
  const set = new Set<string>();

  const mark = (
    x: number,
    y: number,
    state: MatchBoardSnapshotV1['cells'][number]['state'],
    shipId: number | null,
    auto?: boolean,
  ) => {
    const key = `${x}:${y}`;
    const existing = cells.find((cell) => `${cell.x}:${cell.y}` === key);

    if (existing) {
      existing.state = state;
      existing.shipId = shipId;
    } else {
      cells.push({ x, y, state, shipId, ...(auto === true ? { auto: true } : {}) });
    }
    set.add(key);
  };

  for (let x = 0; x < 4; x += 1) {
    mark(x, 0, 'sunk', 1);
  }
  mark(0, 2, 'hit', 2);
  mark(1, 2, 'hit', 2);
  mark(5, 5, 'miss', null, true);

  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      if (!set.has(`${x}:${y}`)) {
        const isSurvivingShipCell = y === 2 && x >= 0 && x < 3;
        cells.push({
          x,
          y,
          state: 'empty',
          shipId: isSurvivingShipCell ? 2 : null,
        });
      }
    }
  }

  expect(cells).toHaveLength(100);

  return {
    version: 1,
    fieldSize: 10,
    cells,
    ships: [
      {
        id: 1,
        size: 4,
        sunk: true,
        cells: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 2, y: 0 },
          { x: 3, y: 0 },
        ],
      },
      {
        id: 2,
        size: 3,
        sunk: false,
        cells: [
          { x: 0, y: 2 },
          { x: 1, y: 2 },
          { x: 2, y: 2 },
        ],
      },
    ],
  };
}

describe('history mappers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps ship stats only when available and covers only sizes 1..4', () => {
    expect(mapShipStats(false, [{ shipSize: 1, count: 3 }])).toBeNull();
    expect(mapShipStats(true, undefined)).toBeNull();
    expect(mapShipStats(true, null)).toBeNull();
    expect(
      mapShipStats(true, [
        { shipSize: 1, count: 2 },
        { shipSize: 1, count: 1 },
        { shipSize: 3, count: 4 },
        { shipSize: 0, count: 9 },
        { shipSize: 5, count: 9 },
      ]),
    ).toEqual({ '1': 3, '2': 0, '3': 4, '4': 0 });
  });

  it('maps accuracy with strict null/zero handling', () => {
    expect(mapAccuracy(false, 10, 5)).toBeNull();
    expect(mapAccuracy(true, null, 5)).toBeNull();
    expect(mapAccuracy(true, 10, null)).toBeNull();
    expect(mapAccuracy(true, 0, 0)).toBeNull();
    expect(mapAccuracy(true, -1, 0)).toBeNull();
    expect(mapAccuracy(true, 5, 0)).toBe(0);
    expect(mapAccuracy(true, 10, 5)).toBe(0.5);
  });

  it('maps rating triple only when flag and every field are present', () => {
    const base = { hasRating: true, ratingBefore: 1000, ratingAfter: 1016, ratingDelta: 16 };
    expect(mapParticipantRating({ ...base, hasRating: false })).toBeNull();
    expect(mapParticipantRating({ ...base, ratingBefore: null })).toBeNull();
    expect(mapParticipantRating({ ...base, ratingAfter: null })).toBeNull();
    expect(mapParticipantRating({ ...base, ratingDelta: null })).toBeNull();
    expect(mapParticipantRating(base)).toEqual({ before: 1000, after: 1016, delta: 16 });
  });

  it('maps data availability flags into fresh object', () => {
    const flags = { hasShots: true, hasShipStats: false, hasBoards: true, hasRating: false };
    const availability = mapDataAvailability(flags);

    expect(availability).toEqual({ shots: true, shipStats: false, boards: true, rating: false });
    expect(availability).not.toBe(flags);
  });

  it('builds participant block without leaking stats when flags are false', () => {
    const hidden = mapParticipantBlock(
      participantInput({
        result: 'LOSS',
        shots: 99,
        hits: 99,
        misses: 99,
        hasShots: false,
        hasShipStats: false,
        hasRating: false,
      }),
      [{ shipSize: 1, count: 4 }],
    );

    expect(hidden).toMatchObject({
      result: 'loss',
      shots: null,
      hits: null,
      misses: null,
      accuracy: null,
      rating: null,
      shipStats: null,
      displayName: 'Alice',
    });

    const full = mapParticipantBlock(participantInput(), [{ shipSize: 2, count: 2 }]);
    expect(full.shipStats).toEqual({ '1': 0, '2': 2, '3': 0, '4': 0 });
    expect(mapParticipantBlock(participantInput()).shipStats).toBeNull();
  });
});

describe('board projections and snapshot validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('projects own board completely with fresh objects', () => {
    const raw = snapshotFixture();
    const own = projectOwnBoard(raw);

    expect(own.version).toBe(1);
    expect(own.fieldSize).toBe(10);
    expect(own.cells).toHaveLength(100);
    expect(own.ships).toHaveLength(2);
    expect(own.ships[1]).toEqual({
      id: 2,
      size: 3,
      sunk: false,
      cells: [
        { x: 0, y: 2 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
      ],
    });
    expect(own.cells[0]).not.toBe(raw.cells[0]);
  });

  it('projects opponent board without surviving ship positions or unrevealed cells', () => {
    const opponent = projectOpponentBoard(snapshotFixture());

    expect(opponent.version).toBe(1);
    expect(opponent.fieldSize).toBe(10);
    expect(opponent.cells).toHaveLength(7);
    expect(opponent.cells.every((cell) => cell.state !== 'empty')).toBe(true);
    expect(opponent.cells.some((cell) => cell.x === 2 && cell.y === 2)).toBe(false);
    expect(opponent.cells.find((cell) => cell.x === 5 && cell.y === 5)).toMatchObject({ state: 'miss', auto: true });

    expect(opponent.ships).toHaveLength(1);
    expect(opponent.ships[0]?.id).toBe(1);
    expect(opponent.ships[0]?.sunk).toBe(true);
    expect(opponent.ships.some((ship) => ship.id === 2)).toBe(false);
  });

  it('rejects malformed stored snapshots with INTERNAL_ERROR and logs paths only', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});

    let thrown: unknown;
    try {
      parseStoredBoard({ version: 1, cells: [] });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toMatchObject({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Board snapshot is unavailable',
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('cells":[]');
  });
});
