import { ORIENTATION } from '@seabattle/game-core';
import { describe, expect, it, vi } from 'vitest';

import type { DragSession } from './placementDragTypes';

import {
  capturePointer,
  DRAG_THRESHOLD_PX,
  getDropLocation,
  getPreviewKey,
  parseCellElement,
  releasePointerCapture,
} from './placementDragUtils';

function makeSession(captureTarget: HTMLElement): DragSession {
  return {
    pointerId: 1,
    kind: 'placed',
    startClientX: 0,
    startClientY: 0,
    captureTarget,
    active: false,
    shipId: 1,
    size: 3,
    orientation: ORIENTATION.HORIZONTAL,
    action: 'cancel',
    target: null,
  };
}

describe('placementDragUtils', () => {
  describe('DRAG_THRESHOLD_PX', () => {
    it('is 5 pixels', () => {
      expect(DRAG_THRESHOLD_PX).toBe(5);
    });
  });

  describe('parseCellElement', () => {
    it('returns coordinates when the element is a cell inside the board', () => {
      const board = document.createElement('div');
      const cell = document.createElement('button');
      cell.setAttribute('data-cell-x', '2');
      cell.setAttribute('data-cell-y', '3');
      board.appendChild(cell);

      expect(parseCellElement(cell, board)).toEqual({ x: 2, y: 3 });
    });

    it('finds the closest cell ancestor', () => {
      const board = document.createElement('div');
      const cell = document.createElement('button');
      cell.setAttribute('data-cell-x', '4');
      cell.setAttribute('data-cell-y', '5');
      const child = document.createElement('span');
      cell.appendChild(child);
      board.appendChild(cell);

      expect(parseCellElement(child, board)).toEqual({ x: 4, y: 5 });
    });

    it('returns null when the cell is outside the board', () => {
      const board = document.createElement('div');
      const cell = document.createElement('button');
      cell.setAttribute('data-cell-x', '1');
      cell.setAttribute('data-cell-y', '1');

      expect(parseCellElement(cell, board)).toBeNull();
    });

    it('returns null for invalid data attributes', () => {
      const board = document.createElement('div');
      const cell = document.createElement('button');
      cell.setAttribute('data-cell-x', 'a');
      cell.setAttribute('data-cell-y', '1');
      board.appendChild(cell);

      expect(parseCellElement(cell, board)).toBeNull();
    });
  });

  describe('getDropLocation', () => {
    it('detects a cell and field membership from elementFromPoint', () => {
      const board = document.createElement('div');
      const field = document.createElement('div');
      field.className = 'seabattle-field';
      const cell = document.createElement('button');
      cell.setAttribute('data-cell-x', '1');
      cell.setAttribute('data-cell-y', '2');
      field.appendChild(cell);
      board.appendChild(field);

      (document as unknown as { elementFromPoint: () => Element | null }).elementFromPoint = () => cell;

      const location = getDropLocation(board, 10, 20);

      expect(location.cell).toEqual({ x: 1, y: 2 });
      expect(location.overField).toBe(true);
    });

    it('reports outside the field when the element is not inside the field container', () => {
      const board = document.createElement('div');
      const field = document.createElement('div');
      field.className = 'seabattle-field';
      const outside = document.createElement('button');
      outside.setAttribute('data-cell-x', '0');
      outside.setAttribute('data-cell-y', '0');
      board.appendChild(field);
      board.appendChild(outside);

      (document as unknown as { elementFromPoint: () => Element | null }).elementFromPoint = () => outside;

      const location = getDropLocation(board, 0, 0);

      expect(location.cell).toEqual({ x: 0, y: 0 });
      expect(location.overField).toBe(false);
    });
  });

  describe('getPreviewKey', () => {
    it('returns a stable string key for a preview', () => {
      const preview = {
        valid: true,
        cells: [
          { x: 0, y: 0 },
          { x: 0, y: 1 },
        ],
      };
      expect(getPreviewKey(preview)).toBe('1:0,0;0,1');
    });

    it('returns null for a null preview', () => {
      expect(getPreviewKey(null)).toBeNull();
    });
  });

  describe('capturePointer / releasePointerCapture', () => {
    it('calls setPointerCapture and releasePointerCapture on the target', () => {
      const target = document.createElement('div');
      const setPointerCaptureMock = vi.fn();
      const releasePointerCaptureMock = vi.fn();
      Object.assign(target, {
        setPointerCapture: setPointerCaptureMock,
        releasePointerCapture: releasePointerCaptureMock,
        hasPointerCapture: () => true,
      });

      const session = makeSession(target);
      capturePointer(session);
      expect(setPointerCaptureMock).toHaveBeenCalledWith(1);

      releasePointerCapture(session);
      expect(releasePointerCaptureMock).toHaveBeenCalledWith(1);
    });

    it('does not throw when the target lacks pointer capture methods', () => {
      const session = makeSession(document.createElement('div'));

      expect(() => capturePointer(session)).not.toThrow();
      expect(() => releasePointerCapture(session)).not.toThrow();
    });
  });
});
