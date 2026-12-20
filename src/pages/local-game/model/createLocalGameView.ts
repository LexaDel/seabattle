import type { BattleShipGameView, State } from '@/widgets/battleship';
import type { PlayerInfo } from '@seabattle/game-core';

import { markSunkShips } from '@/entities/field';
import { getPlayerNames } from '@/widgets/battleship';
import { GAME_OVER } from '@seabattle/game-core';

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
    field:
      currentTurnPlayerId === null
        ? []
        : markSunkShips((state[currentTurnPlayerId] as PlayerInfo).field),
  };
}
