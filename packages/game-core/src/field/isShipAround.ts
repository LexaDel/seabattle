import type { Row } from './field.types';

export function isShipAround(field: Row[], x: number, y: number): boolean {
  const minX = Math.max(x - 1, 0);
  const minY = Math.max(y - 1, 0);
  const maxX = Math.min(x + 1, field.length - 1);
  const maxY = Math.min(y + 1, field[0].cells.length - 1);

  return (
    field[x].cells[y].ship !== -1 ||
    field[minX].cells[y].ship !== -1 ||
    field[x].cells[minY].ship !== -1 ||
    field[maxX].cells[y].ship !== -1 ||
    field[x].cells[maxY].ship !== -1 ||
    field[minX].cells[minY].ship !== -1 ||
    field[maxX].cells[minY].ship !== -1 ||
    field[minX].cells[maxY].ship !== -1 ||
    field[maxX].cells[maxY].ship !== -1
  );
}
