import { getCellCoordinate } from './getCellCoordinate';

type Translate = (key: string, values?: Record<string, string | number>) => string;

export function getCellLabel(x: number, y: number, t?: Translate): string {
  const coord = getCellCoordinate(x, y);

  return t ? t('game.cell.label', { coord }) : `Клетка ${coord}`;
}
