import type { CellModel } from '../../cell';
import type { PlayerInfo } from '../../player';

import { CELL_STATE } from '../../cell';
import { GAME_OVER } from '../model/constants';

export interface PlyResult {
  gameState: string;
  message: string;
  player: PlayerInfo;
  winner: string;
}

export function ply(cell: CellModel, player: PlayerInfo, currentGameState: string): PlyResult {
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
