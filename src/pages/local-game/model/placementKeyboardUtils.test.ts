import { describe, expect, it } from 'vitest';

import { ARROW_MOVES, getEventCell, isCommitKey } from './placementKeyboardUtils';

describe('placementKeyboardUtils', () => {
  describe('isCommitKey', () => {
    it('returns true for Enter and Space keys', () => {
      expect(isCommitKey('Enter')).toBe(true);
      expect(isCommitKey(' ')).toBe(true);
      expect(isCommitKey('Spacebar')).toBe(true);
    });

    it('returns false for other keys', () => {
      expect(isCommitKey('ArrowUp')).toBe(false);
      expect(isCommitKey('Escape')).toBe(false);
      expect(isCommitKey('a')).toBe(false);
    });
  });

  describe('ARROW_MOVES', () => {
    it('maps arrow keys to coordinate deltas', () => {
      expect(ARROW_MOVES.ArrowUp).toEqual([-1, 0]);
      expect(ARROW_MOVES.ArrowDown).toEqual([1, 0]);
      expect(ARROW_MOVES.ArrowLeft).toEqual([0, -1]);
      expect(ARROW_MOVES.ArrowRight).toEqual([0, 1]);
    });
  });

  describe('getEventCell', () => {
    it('extracts coordinates from a cell element', () => {
      const button = document.createElement('button');
      button.setAttribute('data-cell-x', '3');
      button.setAttribute('data-cell-y', '4');

      expect(getEventCell(button)).toEqual({ x: 3, y: 4 });
    });

    it('returns null for non-element targets', () => {
      expect(getEventCell(null)).toBeNull();
      expect(getEventCell(window)).toBeNull();
    });

    it('returns null when data attributes are missing or invalid', () => {
      const div = document.createElement('div');
      div.setAttribute('data-cell-x', 'abc');
      div.setAttribute('data-cell-y', '2');

      expect(getEventCell(div)).toBeNull();
    });

    it('finds the closest cell element in the target ancestors', () => {
      const cell = document.createElement('div');
      cell.setAttribute('data-cell-x', '1');
      cell.setAttribute('data-cell-y', '2');
      const child = document.createElement('span');
      cell.appendChild(child);

      expect(getEventCell(child)).toEqual({ x: 1, y: 2 });
    });
  });
});
