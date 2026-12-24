import { CELL_STATE, createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import {
  cloneField,
  clampCell,
  getOrientationLabel,
  getOrientationStatus,
  markShipCells,
  toggleOrientationValue,
} from './placementBoardUtils';
import { toGameOrientation } from './toGameOrientation';

const messages: Record<string, string> = {
  'game.placement.orientation.horizontal': 'горизонтально',
  'game.placement.orientation.vertical': 'вертикально',
  'game.placement.orientation.status': 'Ориентация: {label}',
  'game.placement.orientation.statusSize': 'Ориентация {size}-палубного корабля: {label}',
};

const t = (key: string, values?: Record<string, string | number>) => {
  const template = messages[key] ?? key;
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
};

describe('placementBoardUtils', () => {
  describe('cloneField', () => {
    it('returns a deep clone of the field', () => {
      const field = createField(4);
      placeShip(field, 1, 2, { x: 0, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });

      const cloned = cloneField(field);

      expect(cloned).not.toBe(field);
      expect(cloned[0]).not.toBe(field[0]);
      expect(cloned[0].cells[0]).not.toBe(field[0].cells[0]);
      expect(cloned[0].cells[0].ship).toBe(1);

      cloned[0].cells[0].ship = 99;
      expect(field[0].cells[0].ship).toBe(1);
    });
  });

  describe('markShipCells', () => {
    it('sets state to SHIP for occupied cells and leaves empty cells untouched', () => {
      const field = createField(4);
      placeShip(field, 1, 2, { x: 0, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });

      markShipCells(field);

      expect(field[0].cells[0].state).toBe(CELL_STATE.SHIP);
      expect(field[0].cells[1].state).toBe(CELL_STATE.SHIP);
      expect(field[0].cells[2].state).toBe(CELL_STATE.EMPTY);
    });
  });

  describe('toggleOrientationValue', () => {
    it('switches horizontal to vertical and back', () => {
      expect(toggleOrientationValue(ORIENTATION.HORIZONTAL)).toBe(ORIENTATION.VERTICAL);
      expect(toggleOrientationValue(ORIENTATION.VERTICAL)).toBe(ORIENTATION.HORIZONTAL);
    });
  });

  describe('getOrientationLabel', () => {
    it('returns localized labels', () => {
      expect(getOrientationLabel(ORIENTATION.HORIZONTAL, t)).toBe('горизонтально');
      expect(getOrientationLabel(ORIENTATION.VERTICAL, t)).toBe('вертикально');
    });
  });

  describe('getOrientationStatus', () => {
    it('returns generic status without size', () => {
      expect(getOrientationStatus(ORIENTATION.HORIZONTAL, t)).toBe('Ориентация: горизонтально');
    });

    it('returns status with ship size', () => {
      expect(getOrientationStatus(ORIENTATION.VERTICAL, t, 4)).toBe('Ориентация 4-палубного корабля: вертикально');
    });
  });

  describe('clampCell', () => {
    const field = createField(5);

    it('keeps coordinates inside the field', () => {
      expect(clampCell(field, { x: 2, y: 3 })).toEqual({ x: 2, y: 3 });
    });

    it('clamps negative coordinates to zero', () => {
      expect(clampCell(field, { x: -5, y: -1 })).toEqual({ x: 0, y: 0 });
    });

    it('clamps coordinates beyond the field size', () => {
      expect(clampCell(field, { x: 10, y: 10 })).toEqual({ x: 4, y: 4 });
    });

    it('handles an empty field', () => {
      expect(clampCell([], { x: 2, y: 3 })).toEqual({ x: 0, y: 0 });
    });
  });
});
