import type { BoardView } from './model.js';

import { parseStoredBoard } from './parseStoredBoard.js';

export function projectOpponentBoard(board: unknown): BoardView {
  const snapshot = parseStoredBoard(board);

  return {
    version: snapshot.version,
    fieldSize: snapshot.fieldSize,
    cells: snapshot.cells
      .filter((cell) => cell.state !== 'empty')
      .map((cell) => ({
        x: cell.x,
        y: cell.y,
        state: cell.state,
        shipId: cell.shipId,
        ...(cell.auto === true ? { auto: true } : {}),
      })),
    ships: snapshot.ships
      .filter((ship) => ship.sunk)
      .map((ship) => ({
        id: ship.id,
        size: ship.size,
        sunk: true,
        cells: ship.cells.map((cell) => ({ x: cell.x, y: cell.y })),
      })),
  };
}
