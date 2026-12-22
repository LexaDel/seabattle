import type { Coordinate } from '@seabattle/game-core';

export const ARROW_MOVES: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function isCommitKey(key: string): boolean {
  return key === 'Enter' || key === ' ' || key === 'Spacebar';
}

export function getEventCell(target: EventTarget | null): Coordinate | null {
  if (!(target instanceof Element)) {
    return null;
  }

  const cell = target.closest<HTMLElement>('[data-cell-x][data-cell-y]');
  if (!cell) {
    return null;
  }

  const x = Number(cell.dataset.cellX);
  const y = Number(cell.dataset.cellY);
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    return null;
  }

  return { x, y };
}
