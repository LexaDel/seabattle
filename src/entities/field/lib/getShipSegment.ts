import type { CellView, ShipOrientation, ShipSegment } from '@/entities/cell';

export type ShipSegmentInfo = {
  orientation: ShipOrientation;
  segment: ShipSegment;
};

type FieldLike = Array<{ cells: CellView[] }>;

const isShipCell = (cell: CellView | undefined): boolean => {
  return Boolean(cell && (cell.state === 'ship' || cell.state === 'hit' || cell.state === 'sunk') && cell.ship >= 0);
};

const sameShip = (cell: CellView, other: CellView | undefined): boolean => {
  return isShipCell(other) && other?.ship === cell.ship;
};

export const getShipSegment = (field: FieldLike, x: number, y: number): ShipSegmentInfo | null => {
  const cell = field[y]?.cells[x];
  if (!cell || !isShipCell(cell)) {
    return null;
  }

  const hasLeft = sameShip(cell, field[y]?.cells[x - 1]);
  const hasRight = sameShip(cell, field[y]?.cells[x + 1]);
  const hasUp = sameShip(cell, field[y - 1]?.cells[x]);
  const hasDown = sameShip(cell, field[y + 1]?.cells[x]);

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
