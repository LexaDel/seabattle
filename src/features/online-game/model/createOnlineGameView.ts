import type { BattleShipGameView, BattleShipStatus } from '@/widgets/battleship';
import type { PlayerGameView } from '@seabattle/game-protocol';

import { markSunkShips } from '@/entities/field';
import { countFieldHits } from '@/widgets/battleship/model';

export function createOnlineGameView(view: PlayerGameView, currentUserId: string): BattleShipGameView {
  const { game } = view;
  const status: BattleShipStatus = game.status === 'PENDING' ? 'IN_PROGRESS' : game.status;
  const ownField = markSunkShips(view.ownField.rows);
  const enemyField = markSunkShips(view.enemyField.rows);

  return {
    status,
    currentTurnPlayerId: game.currentTurnUserId,
    winnerId: game.winnerId,
    players: game.players.map((player) => {
      const isCurrentUser = player.id === currentUserId;
      const field = isCurrentUser ? enemyField : ownField;
      const hits = countFieldHits(field);
      const misses = player.misses;
      const shots = hits + misses;
      const accuracy = shots > 0 ? Math.round((100 * hits) / shots) : 0;

      return {
        id: player.id,
        name: player.displayName,
        kills: player.kills,
        misses: player.misses,
        fleet: isCurrentUser ? view.ownFleet : view.enemyFleet,
        field,
        hits,
        accuracy,
      };
    }),
    field: game.currentTurnUserId === currentUserId ? enemyField : ownField,
    ownField,
    enemyField,
  };
}
