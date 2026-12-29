// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createField } from '../field/createField';
import { createShips } from '../ship/ship';
import { Player } from './player';

describe('Player', () => {
  it('returns player info keyed by the player name', () => {
    const field = createField(2);
    const history = { steps: [] };
    const ships = createShips([{ size: 1 }]);
    const player = new Player('Alice', field, history, ships);

    const result = player.getUser();

    expect(Object.keys(result)).toEqual(['Alice']);
    expect(result.Alice).toEqual({
      name: 'Alice',
      kills: 0,
      misses: 0,
      field,
      history,
      ships,
      isPC: false,
    });
  });

  it('keeps references to the provided field, history and ships', () => {
    const field = createField(2);
    const history = { steps: [] };
    const ships = createShips([{ size: 1 }]);
    const player = new Player('Bob', field, history, ships);

    const info = player.getUser().Bob;

    expect(info.field).toBe(field);
    expect(info.history).toBe(history);
    expect(info.ships).toBe(ships);
  });

  it('marks the player as a computer when requested', () => {
    const player = new Player('computer', createField(1), { steps: [] }, createShips([]), true);

    expect(player.getUser().computer.isPC).toBe(true);
  });
});
