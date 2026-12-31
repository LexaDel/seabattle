import type { Cell } from '../cell/cell';
import type { Row } from '../field/field.types';
import type { PlayerInfo } from '../player/player';

import { CELL_STATE } from '../cell/cell';
import { SIZE_FIELD } from '../field/field.constants';

export const STEP_TIME = 1500;

export const enum STATUS {
  SHOW = 'show',
  ATTACK = 'attack',
}

export enum GAME_MODE {
  USER_VS_PC = 'user_pc',
  USER_VS_USER = 'user_user',
}

export const GAME_OVER = 'game over';
export const COMPUTER_NAME = 'computer';

export interface PlyResult {
  gameState: string;
  message: string;
  player: PlayerInfo;
  winner: string;
}

export function ply(cell: Cell, player: PlayerInfo, currentGameState: string): PlyResult {
  let message = '';
  let winner = '';
  let gameState = currentGameState;

  if (cell.ship !== -1) {
    cell.state = CELL_STATE.HIT;
    const ship = player.ships.get(cell.ship);
    const deathShip = ship && ship.hit();
    if (deathShip) {
      const sunkShipId = cell.ship;
      player.kills++;
      cell.highlight = false;
      player.ships.delete(sunkShipId);
      disableCellsAroundSunkShip(player.field, sunkShipId);
      message = 'Убил';
      if (player.ships.size === 0) {
        message = 'Игра окончена';
        gameState = GAME_OVER;
        winner = player.name;
      }
    } else {
      cell.highlight = false;
      message = 'Попал';
    }
  } else {
    cell.state = CELL_STATE.MISS;
    cell.highlight = false;
    cell.auto = false;
    player.misses++;
    message = 'Промахнулся';
  }

  return {
    gameState,
    message,
    player,
    winner,
  };
}

const SURROUNDING_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function disableCellsAroundSunkShip(field: Row[], shipId: number): void {
  for (const row of field) {
    for (const shipCell of row.cells) {
      if (shipCell.ship !== shipId) continue;

      for (const [dx, dy] of SURROUNDING_OFFSETS) {
        const x = shipCell.x + dx;
        const y = shipCell.y + dy;
        if (x < 0 || x >= field.length || y < 0 || y >= field[x].cells.length) continue;

        const neighbor = field[x].cells[y];
        if (neighbor.ship !== -1) continue;
        if (neighbor.state === CELL_STATE.EMPTY || neighbor.state === CELL_STATE.SHIP) {
          neighbor.state = CELL_STATE.MISS;
          neighbor.auto = true;
        }
        neighbor.highlight = false;
      }
    }
  }
}

export function highlightRiskCells(field: Row[], cell: Cell): void {
  if (cell.state === CELL_STATE.HIT) {
    const { x, y } = cell;
    highlight(x + 1, y, field);
    highlight(x - 1, y, field);
    highlight(x, y + 1, field);
    highlight(x, y - 1, field);
  }
}

function highlight(x: number, y: number, field: Row[]): void {
  if (x >= 0 && x < SIZE_FIELD && y >= 0 && y < SIZE_FIELD) {
    field[x].cells[y].highlight = field[x].cells[y].state === CELL_STATE.EMPTY;
  }
}
