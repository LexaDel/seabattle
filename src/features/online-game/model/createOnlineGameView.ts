import type { PlayerGameView } from '@seabattle/game-protocol';

import type { BattleShipGameView, BattleShipStatus } from '../../../widgets/battleship/model/types';

export function createOnlineGameView(view: PlayerGameView, currentUserId: string): BattleShipGameView {
  const { game } = view;
  const status: BattleShipStatus = game.status === 'PENDING' ? 'IN_PROGRESS' : game.status;

  return {
    status,
    currentTurnPlayerId: game.currentTurnUserId,
    winnerId: game.winnerId,
    players: game.players.map((player) => ({
      id: player.id,
      name: player.displayName,
      kills: player.kills,
      misses: player.misses,
    })),
    field: game.currentTurnUserId === currentUserId ? view.enemyField.rows : view.ownField.rows,
    ownField: view.ownField.rows,
    enemyField: view.enemyField.rows,
  };
}
