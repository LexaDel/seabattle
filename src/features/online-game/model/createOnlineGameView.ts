import type { BattleShipGameView, BattleShipStatus } from '@/widgets/battleship';
import type { PlayerGameView } from '@seabattle/game-protocol';

import { markSunkShips } from '@/entities/field';

export function createOnlineGameView(view: PlayerGameView, currentUserId: string): BattleShipGameView {
  const { game } = view;
  const status: BattleShipStatus = game.status === 'PENDING' ? 'IN_PROGRESS' : game.status;
  const ownField = markSunkShips(view.ownField.rows);
  const enemyField = markSunkShips(view.enemyField.rows);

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
    field: game.currentTurnUserId === currentUserId ? enemyField : ownField,
    ownField,
    enemyField,
  };
}
