const LETTERS = 'АБВГДЕЖЗИК';

export function getCellCoordinate(x: number, y: number): string {
  const column = LETTERS[y] ?? String(y + 1);
  return `${column}${x + 1}`;
}
