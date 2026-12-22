import { getCellCoordinate } from './getCellCoordinate';

export function getCellLabel(x: number, y: number): string {
  return `Клетка ${getCellCoordinate(x, y)}`;
}
