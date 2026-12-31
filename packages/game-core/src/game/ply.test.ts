// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { makeCell, makePlayerInfo } from '../../../../src/test/factories';
import { CELL_STATE } from '../cell/cell';
import { createField } from '../field/createField';
import { Ship } from '../ship/ship';
import { GAME_OVER, ply } from './game';

describe('ply', () => {
  it('marks an empty cell as a miss and increases the miss counter', () => {
    const player = makePlayerInfo({ name: 'Alice' });
    const cell = makeCell({ x: 3, y: 4 });

    const result = ply(cell, player, 'Alice');

    expect(cell.state).toBe(CELL_STATE.MISS);
    expect(cell.highlight).toBe(false);
    expect(cell.auto).toBe(false);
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

  it('marks all surrounding cells as misses after sinking a ship without counting them as misses', () => {
    const field = createField(10);
    const ships = new Map([[0, new Ship(2)]]);
    const player = makePlayerInfo({ name: 'Alice', field, ships });
    field[4].cells[4].ship = 0;
    field[5].cells[4].ship = 0;
    field[4].cells[3].state = CELL_STATE.MISS;
    field[4].cells[3].highlight = true;

    ply(field[4].cells[4], player, 'Alice');

    expect(field[6].cells[4].state).toBe(CELL_STATE.EMPTY);
    expect(field[5].cells[5].state).toBe(CELL_STATE.EMPTY);

    ply(field[5].cells[4], player, 'Alice');

    const shipCells = new Set(['4,4', '5,4']);
    for (const shipCell of [field[4].cells[4], field[5].cells[4]]) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;

          const x = shipCell.x + dx;
          const y = shipCell.y + dy;
          if (shipCells.has(`${x},${y}`)) continue;

          const neighbor = field[x].cells[y];
          expect(neighbor.state).toBe(CELL_STATE.MISS);
          expect(neighbor.highlight).toBe(false);
        }
      }
    }

    expect(player.kills).toBe(1);
    expect(player.misses).toBe(0);
    expect(field[3].cells[4].state).toBe(CELL_STATE.MISS);
    expect(field[3].cells[4].auto).toBe(true);
    expect(field[6].cells[5].state).toBe(CELL_STATE.MISS);
    expect(field[6].cells[5].auto).toBe(true);
    expect(field[4].cells[3].highlight).toBe(false);
    expect(field[4].cells[3].auto).not.toBe(true);
  });

  it('marks only in-bounds surrounding cells at the field edge', () => {
    const field = createField(10);
    const player = makePlayerInfo({ name: 'Alice', field, ships: new Map([[0, new Ship(1)]]) });
    field[0].cells[0].ship = 0;

    ply(field[0].cells[0], player, 'Alice');

    expect(field[0].cells[1].state).toBe(CELL_STATE.MISS);
    expect(field[1].cells[0].state).toBe(CELL_STATE.MISS);
    expect(field[1].cells[1].state).toBe(CELL_STATE.MISS);
    expect(field[2].cells[0].state).toBe(CELL_STATE.EMPTY);
    expect(field[0].cells[2].state).toBe(CELL_STATE.EMPTY);
  });

  it('keeps surrounding cells of other ships intact', () => {
    const field = createField(10);
    const ships = new Map([
      [0, new Ship(1)],
      [1, new Ship(1)],
    ]);
    const player = makePlayerInfo({ name: 'Alice', field, ships });
    field[0].cells[0].ship = 0;
    field[0].cells[2].ship = 1;

    ply(field[0].cells[0], player, 'Alice');

    expect(field[0].cells[1].state).toBe(CELL_STATE.MISS);
    expect(field[0].cells[2].ship).toBe(1);
    expect(field[0].cells[2].state).toBe(CELL_STATE.EMPTY);
  });
});
