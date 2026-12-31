import type { BoardView } from './model.js';

import { parseStoredBoard } from './parseStoredBoard.js';

export function projectOwnBoard(board: unknown): BoardView {
  const snapshot = parseStoredBoard(board);

  return {
    version: snapshot.version,
    fieldSize: snapshot.fieldSize,
    cells: snapshot.cells.map((cell) => ({
      x: cell.x,
      y: cell.y,
      state: cell.state,
      shipId: cell.shipId,
      ...(cell.auto === true ? { auto: true } : {}),
    })),
    ships: snapshot.ships.map((ship) => ({
      id: ship.id,
      size: ship.size,
      sunk: ship.sunk,
      cells: ship.cells.map((cell) => ({ x: cell.x, y: cell.y })),
    })),
  };
}
