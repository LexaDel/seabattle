import type { PlayerInfo } from '@seabattle/game-core';

import { GAME_OVER } from '@seabattle/game-core';

import type { State } from '../../../widgets/battleship/model/createInitialState';
import type { BattleShipGameView } from '../../../widgets/battleship/model/types';

import { getPlayerNames } from '../../../widgets/battleship/model/createInitialState';

export function createLocalGameView(state: State, playersProp: string[]): BattleShipGameView {
  const isGameOver = state.gameState === GAME_OVER;
  const currentTurnPlayerId = isGameOver ? null : state.gameState;

  return {
    status: isGameOver ? 'FINISHED' : 'IN_PROGRESS',
    currentTurnPlayerId,
    winnerId: state.winner === undefined || state.winner === '' ? null : state.winner,
    players: getPlayerNames(playersProp).map((name) => ({
      ...(state[name] as PlayerInfo),
      id: name,
    })),
    field: currentTurnPlayerId === null ? [] : (state[currentTurnPlayerId] as PlayerInfo).field,
  };
}
