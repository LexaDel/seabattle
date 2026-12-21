import { describe, expect, it } from 'vitest';

import { listOfShip } from '@seabattle/game-core';

import { STANDARD_PLACEMENT_FLEET } from './placementFleet';

describe('STANDARD_PLACEMENT_FLEET', () => {
  it('matches the standard battleship fleet composition', () => {
    expect(STANDARD_PLACEMENT_FLEET).toEqual([
      { size: 4, count: 1 },
      { size: 3, count: 2 },
      { size: 2, count: 3 },
      { size: 1, count: 4 },
    ]);
  });

  it('matches game-core ship list', () => {
    const fromGroups = STANDARD_PLACEMENT_FLEET.flatMap((group) =>
      Array.from({ length: group.count }, () => ({ size: group.size })),
    ).toSorted((a, b) => a.size - b.size);

    const fromCore = [...listOfShip].toSorted((a, b) => a.size - b.size);

    expect(fromGroups).toEqual(fromCore);
  });
});
