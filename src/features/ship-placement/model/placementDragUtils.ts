import type { Coordinate } from '@seabattle/game-core';

import type { DragSession, DropLocation } from './placementDragTypes';

export const DRAG_THRESHOLD_PX = 5;

export function parseCellElement(element: Element | null, board: HTMLElement | null): Coordinate | null {
  const cellElement = element?.closest<HTMLElement>('[data-cell-x][data-cell-y]');
  if (!cellElement || !board?.contains(cellElement)) {
    return null;
  }

  const x = Number(cellElement.dataset.cellX);
  const y = Number(cellElement.dataset.cellY);
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    return null;
  }

  return { x, y };
}

export function getDropLocation(board: HTMLElement | null, clientX: number, clientY: number): DropLocation {
  const element = document.elementFromPoint(clientX, clientY);
  const fieldElement = board?.querySelector('.seabattle-field');

  return {
    cell: parseCellElement(element, board),
    overField: Boolean(element && fieldElement?.contains(element)),
  };
}

export function getPreviewKey(preview: { valid: boolean; cells: Coordinate[] } | null): string | null {
  if (!preview) {
    return null;
  }

  return `${preview.valid ? '1' : '0'}:${preview.cells.map((cell) => `${cell.x},${cell.y}`).join(';')}`;
}

export function releasePointerCapture(session: DragSession): void {
  try {
    if (session.captureTarget.hasPointerCapture?.(session.pointerId)) {
      session.captureTarget.releasePointerCapture?.(session.pointerId);
    }
  } catch {
    // The browser may release capture automatically before the pointerup event.
  }
}

export function capturePointer(session: DragSession): void {
  try {
    session.captureTarget.setPointerCapture?.(session.pointerId);
  } catch {
    // Pointer capture is an enhancement; the drag still works while the pointer stays in the screen.
  }
}
