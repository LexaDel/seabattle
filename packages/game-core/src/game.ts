import type { Cell, Coordinate } from './cell';
import type { Row } from './field';
import type { PlayerInfo } from './player';

import { CELL_STATE } from './cell';
import { checkCoordinate, ORIENTATION, SIZE_FIELD } from './field';
import { random } from './random';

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
      player.kills++;
      cell.highlight = false;
      player.ships.delete(cell.ship);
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

let tentativeSteps: {
  steps: Coordinate[];
  hits: Coordinate[];
  orientation?: ORIENTATION;
} = {
  steps: [],
  hits: [],
};

export function calculateCoordinate(playerInfo: PlayerInfo): Coordinate {
  const { field, ships } = playerInfo;

  if (tentativeSteps.steps && tentativeSteps.steps.length > 0) {
    const { x, y } = tentativeSteps.steps.pop()!;
    const ship = ships.get(field[x].cells[y].ship);
    if (ship && !tentativeSteps.orientation) {
      // set orientation
      tentativeSteps.orientation = calculateOrientation({ x, y }, tentativeSteps.hits[tentativeSteps.hits.length - 1]);
      tentativeSteps.steps = [];
      calculateTentativeSteps(field, { x, y }, tentativeSteps.orientation);
    }

    if (ship && ship.getHealth() > 1) {
      // increase hits
      tentativeSteps.hits.push({ x, y });
      tentativeSteps.steps = [];
      calculateTentativeSteps(field, { x, y }, tentativeSteps.orientation);
    }

    if (ship && ship.getHealth() === 1) {
      // reset steps
      tentativeSteps = {
        steps: [],
        hits: [],
      };
    }

    return { x, y };
  }

  let x = random(SIZE_FIELD);
  let y = random(SIZE_FIELD);
  while (field[x].cells[y].state !== CELL_STATE.EMPTY) {
    x = random(SIZE_FIELD);
    y = random(SIZE_FIELD);
  }

  const ship = ships.get(field[x].cells[y].ship);
  if (ship && ship.getHealth() > 1) {
    calculateTentativeSteps(field, { x, y });
    tentativeSteps.hits.push({ x, y });
  }

  return { x, y };
}

function addTentativeStep(field: Row[], coordinate: Coordinate): void {
  if (checkCoordinate(field, coordinate)) {
    tentativeSteps.steps.push(coordinate);
  }
}

function calculateTentativeSteps(field: Row[], coordinate: Coordinate, orientation?: ORIENTATION): void {
  const { x, y } = coordinate;
  if (!orientation) {
    addTentativeStep(field, { x: x + 1, y });
    addTentativeStep(field, { x: x - 1, y });
    addTentativeStep(field, { x, y: y + 1 });
    addTentativeStep(field, { x, y: y - 1 });
  }
  if (orientation === ORIENTATION.HORIZONTAL) {
    const xCoordinates = tentativeSteps.hits.map((hit) => hit.x);
    const maxX = Math.max(...xCoordinates);
    const minX = Math.min(...xCoordinates);

    addTentativeStep(field, { x: maxX + 1, y });
    addTentativeStep(field, { x: minX - 1, y });
  }
  if (orientation === ORIENTATION.VERTICAL) {
    const yCoordinates = tentativeSteps.hits.map((hit) => hit.y);
    const maxY = Math.max(...yCoordinates);
    const minY = Math.min(...yCoordinates);

    addTentativeStep(field, { x, y: maxY + 1 });
    addTentativeStep(field, { x, y: minY - 1 });
  }
}

function calculateOrientation(firstCoordinate: Coordinate, secondCoordinate: Coordinate): ORIENTATION | undefined {
  if (firstCoordinate.x - secondCoordinate.x !== 0) return ORIENTATION.HORIZONTAL;
  if (firstCoordinate.y - secondCoordinate.y !== 0) return ORIENTATION.VERTICAL;

  return;
}
