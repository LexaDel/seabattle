import type { CellView } from '@/entities/cell';

import type { ShipSegmentInfo } from './getShipSegment';

import { getShipSegment } from './getShipSegment';

type FieldLike = Array<{ cells: CellView[] }>;

export const useShipSegment = (
  field: FieldLike,
  cells: CellView[],
  showShips = false,
): Array<ShipSegmentInfo | null> => {
  return cells.map((cell) => getShipSegment(field, cell.x, cell.y, showShips));
};
