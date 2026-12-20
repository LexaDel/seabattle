import type { CellView } from '@/entities/cell';

type RowLike = { x: number; cells: CellView[] };

const isHitState = (state: string): boolean => state === 'hit' || state === 'sunk';

export const markSunkShips = <TRow extends RowLike>(field: TRow[]): TRow[] => {
  const shipCells = new Map<number, CellView[]>();

  for (const row of field) {
    for (const cell of row.cells) {
      if (cell.ship < 0) continue;
      const cells = shipCells.get(cell.ship) ?? [];
      cells.push(cell);
      shipCells.set(cell.ship, cells);
    }
  }

  const sunkShipIds = new Set<number>();
  for (const [shipId, cells] of shipCells) {
    if (cells.length > 0 && cells.every((cell) => isHitState(cell.state))) {
      sunkShipIds.add(shipId);
    }
  }

  if (sunkShipIds.size === 0) {
    return field;
  }

  return field.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => {
      if (!sunkShipIds.has(cell.ship) || cell.state !== 'hit') {
        return cell;
      }

      return {
        ...cell,
        state: 'sunk',
      };
    }),
  })) as TRow[];
};
