import type { AiDifficulty, PlayerInfo } from '@seabattle/game-core';

import { CELL_STATE, collectPlayerFleetShips, SIZE_FIELD } from '@seabattle/game-core';

import type { AiMatchSideReport, BoardCellView, BoardView, MatchResultView, ReportAiMatchInput } from './types';

export interface BuildAiMatchReportInput {
  clientMatchId: string;
  difficulty: AiDifficulty;
  startedAt: string;
  finishedAt: string;
  result: MatchResultView;
  youShooter: PlayerInfo;
  youOwnFieldSource: PlayerInfo;
  aiShooter: PlayerInfo;
  aiOwnFieldSource: PlayerInfo;
}

const SHIP_SIZES = [1, 2, 3, 4] as const;

/**
 * Mirrors server `buildLiveMatchSideData` / `buildMatchBoardSnapshot` for local games.
 * In game-core PlayerInfo holds the target field of this entry; a participant's own field
 * lives on the opponent's entry (`youOwnFieldSource`).
 */
export function buildAiMatchReport(input: BuildAiMatchReportInput): ReportAiMatchInput {
  return {
    clientMatchId: input.clientMatchId,
    aiDifficulty: input.difficulty,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    result: input.result,
    you: buildSideReport(input.youShooter, input.youOwnFieldSource),
    ai: buildSideReport(input.aiShooter, input.aiOwnFieldSource),
  };
}

function buildSideReport(shooter: PlayerInfo, ownFieldSource: PlayerInfo): AiMatchSideReport {
  let hits = 0;

  for (const row of shooter.field) {
    for (const cell of row.cells) {
      if (cell.state === CELL_STATE.HIT) {
        hits += 1;
      }
    }
  }

  const misses = shooter.misses;
  const sunkBySize = new Map<number, number>(SHIP_SIZES.map((size) => [size, 0]));

  for (const ship of collectPlayerFleetShips(shooter)) {
    if (ship.health <= 0) {
      sunkBySize.set(ship.size, (sunkBySize.get(ship.size) ?? 0) + 1);
    }
  }

  return {
    shots: hits + misses,
    hits,
    misses,
    shipStats: SHIP_SIZES.map((shipSize) => ({ shipSize, count: sunkBySize.get(shipSize) ?? 0 })),
    board: buildBoardSnapshot(ownFieldSource),
  };
}

function buildBoardSnapshot(player: PlayerInfo): BoardView {
  const fleet = collectPlayerFleetShips(player);
  const sunkShipIds = new Set(fleet.filter((ship) => ship.health <= 0).map((ship) => ship.id));
  const cells: BoardCellView[] = player.field.flatMap((row) =>
    row.cells.map((cell) => ({
      x: cell.x,
      y: cell.y,
      state: toSnapshotCellState(cell.state, cell.ship, sunkShipIds),
      shipId: cell.ship >= 0 ? cell.ship : null,
      ...(cell.state === CELL_STATE.MISS && cell.auto === true ? { auto: true } : {}),
    })),
  );

  return {
    version: 1,
    fieldSize: SIZE_FIELD,
    cells,
    ships: fleet
      .toSorted((a, b) => a.id - b.id)
      .map((ship) => ({
        id: ship.id,
        size: ship.size,
        sunk: ship.health <= 0,
        cells: cells.filter((cell) => cell.shipId === ship.id).map(({ x, y }) => ({ x, y })),
      })),
  };
}

function toSnapshotCellState(
  state: CELL_STATE,
  shipId: number,
  sunkShipIds: ReadonlySet<number>,
): BoardCellView['state'] {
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
