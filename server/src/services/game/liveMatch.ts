import type { PlayerInfo } from '@seabattle/game-core';

import { CELL_STATE, collectPlayerFleetShips, SIZE_FIELD } from '@seabattle/game-core';
import { z } from 'zod';

export const MATCH_BOARD_SNAPSHOT_VERSION = 1;
export const MATCH_DATA_VERSION = 1;
export const SHIP_SIZES = [1, 2, 3, 4] as const;

const boardCellStateSchema = z.enum(['empty', 'miss', 'hit', 'sunk']);
const coordinateSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
});

const matchBoardCellSchema = coordinateSchema.extend({
  state: boardCellStateSchema,
  shipId: z.number().int().min(0).nullable(),
  auto: z.boolean().optional(),
});

const matchBoardShipSchema = z.object({
  id: z.number().int().min(0),
  size: z.number().int().min(1).max(4),
  sunk: z.boolean(),
  cells: z.array(coordinateSchema),
});

export const matchBoardSnapshotSchema = z
  .object({
    version: z.literal(MATCH_BOARD_SNAPSHOT_VERSION),
    fieldSize: z.literal(SIZE_FIELD),
    cells: z.array(matchBoardCellSchema),
    ships: z.array(matchBoardShipSchema),
  })
  .superRefine((board, context) => {
    if (board.cells.length !== board.fieldSize * board.fieldSize) {
      context.addIssue({
        code: 'custom',
        path: ['cells'],
        message: 'Board snapshot must contain one cell per field position',
      });
    }
  });

const shipStatSchema = z.object({
  shipSize: z.number().int().min(1).max(4),
  count: z.number().int().min(0),
});

export const liveMatchSideSchema = z
  .object({
    shots: z.number().int().min(0),
    hits: z.number().int().min(0),
    misses: z.number().int().min(0),
    shipStats: z.array(shipStatSchema),
    board: matchBoardSnapshotSchema,
  })
  .superRefine((side, context) => {
    if (side.hits + side.misses !== side.shots) {
      context.addIssue({
        code: 'custom',
        path: ['shots'],
        message: 'Shots must equal hits plus misses',
      });
    }

    const shipSizes = side.shipStats.map((stat) => stat.shipSize).toSorted((a, b) => a - b);

    if (shipSizes.length !== 4 || shipSizes.some((size, index) => size !== index + 1)) {
      context.addIssue({
        code: 'custom',
        path: ['shipStats'],
        message: 'Ship stats must include exactly one entry for each ship size 1..4',
      });
    }
  });

export const liveMatchDataSchema = z.object({
  player1: liveMatchSideSchema,
  player2: liveMatchSideSchema,
});

export type MatchBoardSnapshotV1 = z.infer<typeof matchBoardSnapshotSchema>;
export type MatchBoardCellState = z.infer<typeof boardCellStateSchema>;
export type LiveMatchSideData = z.infer<typeof liveMatchSideSchema>;
export type LiveMatchData = z.infer<typeof liveMatchDataSchema>;

export function buildMatchBoardSnapshot(player: PlayerInfo): MatchBoardSnapshotV1 {
  const fleet = collectPlayerFleetShips(player);
  const sunkShipIds = new Set(fleet.filter((ship) => ship.health <= 0).map((ship) => ship.id));
  const cells = player.field.flatMap((row) =>
    row.cells.map((cell) => ({
      x: cell.x,
      y: cell.y,
      state: toSnapshotCellState(cell.state, cell.ship, sunkShipIds),
      shipId: cell.ship >= 0 ? cell.ship : null,
      ...(cell.state === CELL_STATE.MISS && cell.auto === true ? { auto: true } : {}),
    })),
  );
  const ships = fleet
    .toSorted((a, b) => a.id - b.id)
    .map((ship) => ({
      id: ship.id,
      size: ship.size,
      sunk: ship.health <= 0,
      cells: cells.filter((cell) => cell.shipId === ship.id).map(({ x, y }) => ({ x, y })),
    }));

  return {
    version: MATCH_BOARD_SNAPSHOT_VERSION,
    fieldSize: SIZE_FIELD,
    cells,
    ships,
  };
}

/**
 * Builds live match metrics for a participant from their target field
 * (shots, hits, misses, sunk ships) and their own field snapshot.
 */
export function buildLiveMatchSideData(shooter: PlayerInfo, ownFieldSource: PlayerInfo): LiveMatchSideData {
  const hits = countPlayerHits(shooter);
  const misses = shooter.misses;

  return {
    shots: hits + misses,
    hits,
    misses,
    shipStats: buildSunkShipStats(shooter),
    board: buildMatchBoardSnapshot(ownFieldSource),
  };
}

function countPlayerHits(player: PlayerInfo): number {
  let hits = 0;

  for (const row of player.field) {
    for (const cell of row.cells) {
      if (cell.state === CELL_STATE.HIT) {
        hits += 1;
      }
    }
  }

  return hits;
}

function buildSunkShipStats(player: PlayerInfo): LiveMatchSideData['shipStats'] {
  const sunkBySize = new Map<number, number>(SHIP_SIZES.map((size) => [size, 0]));

  for (const ship of collectPlayerFleetShips(player)) {
    if (ship.health > 0) continue;

    sunkBySize.set(ship.size, (sunkBySize.get(ship.size) ?? 0) + 1);
  }

  return SHIP_SIZES.map((shipSize) => ({
    shipSize,
    count: sunkBySize.get(shipSize) ?? 0,
  }));
}

function toSnapshotCellState(state: CELL_STATE, shipId: number, sunkShipIds: ReadonlySet<number>): MatchBoardCellState {
  if (shipId >= 0 && sunkShipIds.has(shipId)) {
    return 'sunk';
  }

  if (state === CELL_STATE.HIT) {
    return 'hit';
  }

  if (state === CELL_STATE.MISS) {
    return 'miss';
  }

  return 'empty';
}
