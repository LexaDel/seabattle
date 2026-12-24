import type { History, PlayerInfo, PreparedPlacement, RandomFn, Row } from '@seabattle/game-core';

import {
  CELL_STATE,
  COMPUTER_NAME,
  createField,
  createShips,
  fillRandom,
  listOfShip,
  Player,
  SIZE_FIELD,
  STATUS,
} from '@seabattle/game-core';

export interface State {
  [name: string]: PlayerInfo | string | undefined;
  gameState: string;
  message?: string;
  status: string;
  winner?: string;
}

export type PreparedPlacements = {
  player1?: PreparedPlacement;
  player2?: PreparedPlacement;
};

export function getPlayerNames(players: string[]): string[] {
  const names = [...players];
  if (names.length === 1) {
    names.push(COMPUTER_NAME);
  }
  return names;
}

function normalizeFieldState(field: Row[]): void {
  for (const row of field) {
    for (const cell of row.cells) {
      cell.state = CELL_STATE.EMPTY;
      cell.highlight = false;
    }
  }
}

function resolvePlacement(prepared: PreparedPlacement | undefined, rng?: RandomFn): PreparedPlacement {
  if (prepared) {
    normalizeFieldState(prepared.field);
    return prepared;
  }

  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);
  fillRandom(field, ships, rng);
  return { field, ships };
}

export function createInitialState(
  playersProp: string[],
  rng?: RandomFn,
  preparedPlacements?: PreparedPlacements,
): State {
  const { field: fieldP1, ships: shipsP1 } = resolvePlacement(preparedPlacements?.player1, rng);
  const { field: fieldP2, ships: shipsP2 } = resolvePlacement(preparedPlacements?.player2, rng);
  const history: History = { steps: [] };
  const players = getPlayerNames(playersProp);
  const isPC = playersProp.length === 1;

  const player1 = new Player(players[0], fieldP2, history, shipsP1);
  const player2 = new Player(players[1], fieldP1, history, shipsP2, isPC);

  return {
    gameState: players[0],
    status: STATUS.ATTACK,
    ...player1.getUser(),
    ...player2.getUser(),
  };
}
