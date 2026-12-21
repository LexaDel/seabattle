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

export function createLocalGameView(state: State, playersProp: string[]): BattleShipGameView {
  const isGameOver = state.gameState === GAME_OVER;
  const currentTurnPlayerId = isGameOver ? null : state.gameState;

  return {
    status: isGameOver ? 'FINISHED' : 'IN_PROGRESS',
    currentTurnPlayerId,
    winnerId: state.winner === undefined || state.winner === '' ? null : state.winner,
    players: getPlayerNames(playersProp).map((name) => {
      const player = state[name] as PlayerInfo;
      const opponentName = getPlayerNames(playersProp).find((otherName) => otherName !== name)!;
      const opponent = state[opponentName] as PlayerInfo;
      const field = markSunkShips(opponent.field);
      const hits = countFieldHits(field);
      const misses = player.misses;
      const shots = hits + misses;
      const accuracy = shots > 0 ? Math.round((100 * hits) / shots) : 0;

      return {
        ...player,
        id: name,
        fleet: toFleetView(player),
        field,
        hits,
        accuracy,
      };
    }),
    field: currentTurnPlayerId === null ? [] : markSunkShips((state[currentTurnPlayerId] as PlayerInfo).field),
  };
}
