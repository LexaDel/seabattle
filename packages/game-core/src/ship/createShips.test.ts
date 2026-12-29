// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createShips } from './ship';

describe('createShips', () => {
  it('creates a ship for every list item and keeps the list order as keys', () => {
    const ships = createShips([{ size: 1 }, { size: 2 }, { size: 4 }]);

    expect(Array.from(ships.keys())).toEqual([0, 1, 2]);
    expect(ships.get(0)?.getSize()).toBe(1);
    expect(ships.get(1)?.getSize()).toBe(2);
    expect(ships.get(2)?.getSize()).toBe(4);
  });

  it('creates independent ship instances', () => {
    const ships = createShips([{ size: 2 }, { size: 2 }]);

    expect(ships.get(0)).not.toBe(ships.get(1));
  });

  it('returns an empty map for an empty list', () => {
    const ships = createShips([]);

    expect(ships.size).toBe(0);
  });
});
