import type { PlayerFleetView } from '@/entities/ship';
import type { BattleShipGameView, State } from '@/widgets/battleship';
import type { PlayerInfo } from '@seabattle/game-core';

import { markSunkShips } from '@/entities/field';
import { collectPlayerFleetShips } from '@/entities/ship';
import { getPlayerNames } from '@/widgets/battleship';
import { countFieldHits } from '@/widgets/battleship/model';
import { GAME_OVER } from '@seabattle/game-core';

function toFleetView(player: PlayerInfo): PlayerFleetView {
  const ships = collectPlayerFleetShips(player).map((ship) => ({
    id: ship.id,
    size: ship.size,
    sunk: ship.health <= 0,
  }));

  return {
    total: ships.length,
    remaining: ships.filter((ship) => !ship.sunk).length,
    ships,
  };
}

export function createLocalGameView(
  state: State,
  playersProp: string[],
  perspectivePlayerId?: string,
): BattleShipGameView {
  const isGameOver = state.gameState === GAME_OVER;
  const currentTurnPlayerId = isGameOver ? null : state.gameState;
  const [player1Name, player2Name] = getPlayerNames(playersProp);
  const player1 = state[player1Name] as PlayerInfo;
  const player2 = state[player2Name] as PlayerInfo;
  const player1ShipsField = markSunkShips(player2.field);
  const player2ShipsField = markSunkShips(player1.field);
  const isPlayer2Perspective = perspectivePlayerId === player2Name;
  const ownField = isPlayer2Perspective ? player2ShipsField : player1ShipsField;
  const enemyField = isPlayer2Perspective ? player1ShipsField : player2ShipsField;

  return {
    status: isGameOver ? 'FINISHED' : 'IN_PROGRESS',
    currentTurnPlayerId,
    winnerId: state.winner === undefined || state.winner === '' ? null : state.winner,
    players: getPlayerNames(playersProp).map((name) => {
      const player = state[name] as PlayerInfo;
      // In the local game model PlayerInfo stores the target field and the
      // remaining ships of that field, so the player's own fleet lives on the
      // opponent's PlayerInfo entry.
      const ownFleetSource = name === player1Name ? player2 : player1;
      const targetField = name === player1Name ? player2ShipsField : player1ShipsField;
      const hits = countFieldHits(targetField);
      const misses = player.misses;
      const shots = hits + misses;
      const accuracy = shots > 0 ? Math.round((100 * hits) / shots) : 0;

      return {
        ...player,
        id: name,
        fleet: toFleetView(ownFleetSource),
        hits,
        accuracy,
      };
    }),
    ownField,
    enemyField,
  };
}
