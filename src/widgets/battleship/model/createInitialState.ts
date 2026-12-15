import type { History, PlayerInfo } from '../../../entities/player';

import { createField, fillRandom, SIZE_FIELD } from '../../../entities/field';
import { COMPUTER_NAME, STATUS } from '../../../entities/game';
import { Player } from '../../../entities/player';
import { createShips, listOfShip } from '../../../entities/ship';

export interface State {
  [name: string]: PlayerInfo | string | undefined;
  gameState: string;
  message?: string;
  status: string;
  winner?: string;
}

export function getPlayerNames(players: string[]): string[] {
  const names = [...players];
  if (names.length === 1) {
    names.push(COMPUTER_NAME);
  }
  return names;
}

export function createInitialState(playersProp: string[]): State {
  const fieldP1 = createField(SIZE_FIELD);
  const fieldP2 = createField(SIZE_FIELD);
  const shipsP1 = createShips(listOfShip);
  const shipsP2 = createShips(listOfShip);
  const history: History = { steps: [] };
  const players = getPlayerNames(playersProp);
  const isPC = playersProp.length === 1;

  // TODO: вынести в создание или поля или игрока
  fillRandom(fieldP1, shipsP1);
  fillRandom(fieldP2, shipsP2);
  const player1 = new Player(players[0], fieldP2, history, shipsP1);
  const player2 = new Player(players[1], fieldP1, history, shipsP2, isPC);

  return {
    gameState: players[0],
    status: STATUS.ATTACK,
    ...player1.getUser(),
    ...player2.getUser(),
  };
}
