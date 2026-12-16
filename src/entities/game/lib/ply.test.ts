import { describe, expect, it } from 'vitest';

import { makeCell, makePlayerInfo } from '../../../test/factories';
import { CELL_STATE } from '../../cell';
import { Ship } from '../../ship';
import { GAME_OVER } from '../model/constants';
import { ply } from './ply';

describe('ply', () => {
  it('marks an empty cell as a miss and increases the miss counter', () => {
    const player = makePlayerInfo({ name: 'Alice' });
    const cell = makeCell({ x: 3, y: 4 });

    const result = ply(cell, player, 'Alice');

    expect(cell.state).toBe(CELL_STATE.MISS);
    expect(cell.highlight).toBe(false);
    expect(player.misses).toBe(1);
    expect(player.kills).toBe(0);
    expect(result).toEqual({
      gameState: 'Alice',
      message: 'Промахнулся',
      player,
      winner: '',
    });
  });

  it('damages a ship without destroying it', () => {
    const ship = new Ship(2);
    const player = makePlayerInfo({ name: 'Alice', ships: new Map([[0, ship]]) });
    const cell = makeCell({ ship: 0, highlight: true });

    const result = ply(cell, player, 'Alice');

    expect(cell.state).toBe(CELL_STATE.HIT);
    expect(cell.highlight).toBe(false);
    expect(ship.getHealth()).toBe(1);
    expect(player.kills).toBe(0);
    expect(player.ships.has(0)).toBe(true);
    expect(result.message).toBe('Попал');
    expect(result.gameState).toBe('Alice');
    expect(result.winner).toBe('');
  });

  it('removes a destroyed ship and increases the kill counter', () => {
    const destroyedShip = new Ship(1);
    const remainingShip = new Ship(2);
    const player = makePlayerInfo({
      name: 'Alice',
      ships: new Map([
        [0, destroyedShip],
        [1, remainingShip],
      ]),
    });
    const cell = makeCell({ ship: 0 });

    const result = ply(cell, player, 'Alice');

    expect(cell.state).toBe(CELL_STATE.HIT);
    expect(destroyedShip.getHealth()).toBe(0);
    expect(player.kills).toBe(1);
    expect(player.ships.has(0)).toBe(false);
    expect(player.ships.has(1)).toBe(true);
    expect(result.message).toBe('Убил');
    expect(result.gameState).toBe('Alice');
    expect(result.winner).toBe('');
  });

  it('finishes the game when the last ship is destroyed', () => {
    const player = makePlayerInfo({ name: 'Alice', ships: new Map([[0, new Ship(1)]]) });
    const cell = makeCell({ ship: 0 });

    const result = ply(cell, player, 'Bob');

    expect(player.kills).toBe(1);
    expect(player.ships.size).toBe(0);
    expect(result.message).toBe('Игра окончена');
    expect(result.gameState).toBe(GAME_OVER);
    expect(result.winner).toBe('Alice');
  });

  it('treats a hit on an unknown ship as a regular hit', () => {
    const player = makePlayerInfo({ name: 'Alice' });
    const cell = makeCell({ ship: 99 });

    const result = ply(cell, player, 'Alice');

    expect(cell.state).toBe(CELL_STATE.HIT);
    expect(player.kills).toBe(0);
    expect(player.ships.size).toBe(0);
    expect(result.message).toBe('Попал');
  });
});
