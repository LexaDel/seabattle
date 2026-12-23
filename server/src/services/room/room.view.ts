import type { PlayerInfo, Row } from '@seabattle/game-core';
import type {
  FieldCellState,
  FieldView,
  GamePlayerView,
  GameStateEvent,
  GameStateView,
  PlayerFleetView,
  PlayerGameView,
  RoomPlayerView,
  RoomView,
} from '@seabattle/game-protocol';

import { CELL_STATE, collectPlayerFleetShips, SIZE_FIELD } from '@seabattle/game-core';

import { ApiError } from '../../utils/ApiError.js';
import { getOwnFieldSource, getTargetPlayer } from './room.battle.js';
import { getOpponentId, type RoomMeta } from './room.model.js';

export function toRoomView(meta: RoomMeta): RoomView {
  const { game } = meta;
  const players: RoomPlayerView[] = [toPlayerView(meta, game.player1.id, game.player1.displayName)];

  if (game.player2) {
    players.push(toPlayerView(meta, game.player2.id, game.player2.displayName));
  }

  return {
    roomCode: game.roomCode,
    status: game.status,
    players,
    winnerId: game.winnerId,
    startedAt: game.startedAt?.toISOString() ?? null,
    finishedAt: game.finishedAt?.toISOString() ?? null,
    expiresAt: game.expiresAt?.toISOString() ?? null,
    game: toGameStateView(meta),
    placement: meta.placement
      ? {
          deadline: new Date(meta.placement.deadline).toISOString(),
          readyPlayerIds: [...meta.placement.placements.keys()],
        }
      : null,
  };
}

export function toGameStateView(meta: RoomMeta): GameStateView | null {
  const { battle, game } = meta;

  if (!battle) {
    return null;
  }

  const players: GamePlayerView[] = [];
  const player1 = battle.players.get(game.player1Id);

  if (player1) {
    players.push({
      id: game.player1Id,
      displayName: game.player1.displayName,
      kills: player1.kills,
      misses: player1.misses,
    });
  }

  if (game.player2Id && game.player2) {
    const player2 = battle.players.get(game.player2Id);

    if (player2) {
      players.push({
        id: game.player2Id,
        displayName: game.player2.displayName,
        kills: player2.kills,
        misses: player2.misses,
      });
    }
  }

  return {
    roomCode: game.roomCode,
    status: game.status,
    currentTurnUserId: battle.currentTurnUserId,
    turnDeadline: battle.turnDeadline === null ? null : new Date(battle.turnDeadline).toISOString(),
    winnerId: battle.winnerId,
    message: battle.message,
    players,
    pausedUserId: meta.pause?.userId ?? null,
    reconnectDeadline: meta.pause ? new Date(meta.pause.deadline).toISOString() : null,
  };
}

export function buildPlayerGameView(meta: RoomMeta, userId: string): PlayerGameView {
  const game = toGameStateView(meta);
  const { battle } = meta;

  if (!game || !battle) {
    throw new ApiError('Game is not in progress', 409);
  }

  const opponentId = getOpponentId(meta.game, userId);
  const ownFieldSource = getOwnFieldSource(battle, userId, opponentId);
  const enemyFieldSource = getTargetPlayer(battle, userId);

  return {
    game,
    ownField: toFieldView(ownFieldSource.field, true, getSunkShipIds(ownFieldSource)),
    enemyField: toFieldView(enemyFieldSource.field, false, getSunkShipIds(enemyFieldSource)),
    ownFleet: toOwnFleetView(ownFieldSource),
    enemyFleet: toEnemyFleetView(enemyFieldSource),
  };
}

export function buildGameStateEvents(meta: RoomMeta): GameStateEvent[] {
  const events: GameStateEvent[] = [];

  for (const userId of meta.battle?.players.keys() ?? []) {
    events.push({ userId, view: buildPlayerGameView(meta, userId) });
  }

  return events;
}

function toPlayerView(meta: RoomMeta, id: string, displayName: string): RoomPlayerView {
  return {
    id,
    displayName,
    ready: meta.ready.get(id) ?? false,
    connected: (meta.connections.get(id)?.size ?? 0) > 0,
  };
}

function toFieldView(field: Row[], revealShips: boolean, sunkShipIds: ReadonlySet<number>): FieldView {
  return {
    size: SIZE_FIELD,
    rows: field.map((row) => ({
      x: row.x,
      cells: row.cells.map((cell) => {
        const isSunkShip = cell.ship >= 0 && sunkShipIds.has(cell.ship);

        return {
          x: cell.x,
          y: cell.y,
          state: toFieldCellState(cell.state, isSunkShip),
          ship: revealShips || isSunkShip ? cell.ship : -1,
          highlight: !revealShips && cell.highlight,
        };
      }),
    })),
  };
}

function toFieldCellState(state: CELL_STATE, isSunkShip: boolean): FieldCellState {
  if (state === CELL_STATE.HIT) {
    return isSunkShip ? 'sunk' : 'hit';
  }

  if (state === CELL_STATE.MISS) {
    return 'miss';
  }

  return 'empty';
}

function getSunkShipIds(player: PlayerInfo): ReadonlySet<number> {
  return new Set(
    collectPlayerFleetShips(player)
      .filter((ship) => ship.health <= 0)
      .map((ship) => ship.id),
  );
}

function toOwnFleetView(player: PlayerInfo): PlayerFleetView {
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

function toEnemyFleetView(player: PlayerInfo): PlayerFleetView {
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
