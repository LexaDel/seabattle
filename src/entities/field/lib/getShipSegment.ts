import type { CellView, ShipOrientation, ShipSegment } from '@/entities/cell';

export type ShipSegmentInfo = {
  orientation: ShipOrientation;
  segment: ShipSegment;
};

type FieldLike = Array<{ cells: CellView[] }>;

const isShipCell = (cell: CellView | undefined, showShips = false): boolean => {
  return Boolean(
    cell &&
    (cell.state === 'ship' ||
      cell.state === 'hit' ||
      cell.state === 'sunk' ||
      (showShips && cell.state !== 'miss' && cell.ship >= 0)) &&
    cell.ship >= 0,
  );
};

const sameShip = (cell: CellView, other: CellView | undefined, showShips = false): boolean => {
  return isShipCell(other, showShips) && other?.ship === cell.ship;
};

export const getShipSegment = (field: FieldLike, x: number, y: number, showShips = false): ShipSegmentInfo | null => {
  const cell = field[x]?.cells[y];
  if (!cell || !isShipCell(cell, showShips)) {
    return null;
  }

  const hasLeft = sameShip(cell, field[x]?.cells[y - 1], showShips);
  const hasRight = sameShip(cell, field[x]?.cells[y + 1], showShips);
  const hasUp = sameShip(cell, field[x - 1]?.cells[y], showShips);
  const hasDown = sameShip(cell, field[x + 1]?.cells[y], showShips);

  const horizontal = hasLeft || hasRight;
  const vertical = hasUp || hasDown;

  if (!horizontal && !vertical) {
    return { orientation: 'single', segment: 'single' };
  }

  if (horizontal) {
    if (!hasLeft && hasRight) return { orientation: 'horizontal', segment: 'start' };
    if (hasLeft && hasRight) return { orientation: 'horizontal', segment: 'middle' };
    if (hasLeft && !hasRight) return { orientation: 'horizontal', segment: 'end' };
  }

  if (!hasUp && hasDown) return { orientation: 'vertical', segment: 'start' };
  if (hasUp && hasDown) return { orientation: 'vertical', segment: 'middle' };
  return { orientation: 'vertical', segment: 'end' };
};
