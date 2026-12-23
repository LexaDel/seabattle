import type { PlacementPayload } from '@seabattle/game-protocol';

import { getShipPlacement, ORIENTATION } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { toPreparedPlacement } from './room.placement.js';

const VALID_SHIPS: PlacementPayload['ships'] = [
  { id: 9, x: 0, y: 0, orientation: 'horizontal' },
  { id: 7, x: 5, y: 0, orientation: 'horizontal' },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' },
  { id: 6, x: 0, y: 4, orientation: 'vertical' },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' },
  { id: 3, x: 3, y: 9, orientation: 'horizontal' },
];

function createPayload(overrides: Partial<PlacementPayload> = {}): PlacementPayload {
  return {
    roomCode: 'ABC23456',
    ships: VALID_SHIPS,
    ...overrides,
  };
}

function replaceShip(id: number, replacement: PlacementPayload['ships'][number]): PlacementPayload {
  return createPayload({
    ships: VALID_SHIPS.map((ship) => (ship.id === id ? replacement : ship)),
  });
}

describe('toPreparedPlacement', () => {
  it('builds a standard fleet and places ships with the payload coordinates', () => {
    const prepared = toPreparedPlacement(createPayload());

    expect([...prepared.ships.keys()]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...prepared.ships.values()].map((ship) => ship.getSize())).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
    expect([...prepared.ships.values()].every((ship) => ship.getHealth() === ship.getSize())).toBe(true);
    expect(getShipPlacement(prepared.field, 9)).toEqual({
      x: 0,
      y: 0,
      orientation: ORIENTATION.HORIZONTAL,
      size: 4,
    });
    expect(getShipPlacement(prepared.field, 6)).toEqual({
      x: 0,
      y: 4,
      orientation: ORIENTATION.VERTICAL,
      size: 2,
    });
    expect(prepared.field.flatMap((row) => row.cells).filter((cell) => cell.ship !== -1)).toHaveLength(20);
  });

  it('rejects an incomplete fleet', () => {
    expect(() => toPreparedPlacement(createPayload({ ships: VALID_SHIPS.slice(0, 9) }))).toThrow(
      'Fleet must contain exactly 10 ships',
    );
  });

  it('rejects an unknown ship id', () => {
    expect(() => toPreparedPlacement(replaceShip(9, { ...VALID_SHIPS[0], id: 10 }))).toThrow('Unknown ship id: 10');
  });

  it('rejects a duplicate ship id', () => {
    expect(() => toPreparedPlacement(replaceShip(3, { ...VALID_SHIPS[0], id: 0 }))).toThrow('Duplicate ship id: 0');
  });

  it('rejects an unsupported ship orientation', () => {
    expect(() => toPreparedPlacement(replaceShip(0, { ...VALID_SHIPS[6], orientation: 'diagonal' as never }))).toThrow(
      'Ship orientation must be horizontal or vertical',
    );
  });

  it('rejects a ship that goes out of bounds', () => {
    expect(() => toPreparedPlacement(replaceShip(9, { id: 9, x: 7, y: 0, orientation: 'horizontal' }))).toThrow(
      'Invalid placement for ship 9',
    );
  });

  it('rejects overlapping ships', () => {
    expect(() => toPreparedPlacement(replaceShip(0, { id: 0, x: 0, y: 0, orientation: 'horizontal' }))).toThrow(
      'Invalid placement for ship 0',
    );
  });

  it('rejects ships placed next to each other', () => {
    expect(() => toPreparedPlacement(replaceShip(0, { id: 0, x: 4, y: 0, orientation: 'horizontal' }))).toThrow(
      'Invalid placement for ship 0',
    );
  });

  it('does not modify standard ship sizes based on ship ids', () => {
    const prepared = toPreparedPlacement(createPayload());

    expect(prepared.ships.get(0)?.getSize()).toBe(1);
    expect(prepared.ships.get(9)?.getSize()).toBe(4);
  });
});
