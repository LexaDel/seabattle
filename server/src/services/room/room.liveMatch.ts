import type { LiveMatchData } from '../game/liveMatch.js';
import type { RoomMeta } from './room.model.js';

import { buildLiveMatchSideData } from '../game/liveMatch.js';
import { getOwnFieldSource, getTargetPlayer } from './room.battle.js';

export function buildLiveMatchData(meta: RoomMeta): LiveMatchData | undefined {
  const { battle, game } = meta;
  const player2Id = game.player2Id;

  if (!battle || !player2Id) {
    return undefined;
  }

  try {
    return {
      player1: buildLiveMatchSideData(
        getTargetPlayer(battle, game.player1Id),
        getOwnFieldSource(battle, game.player1Id, player2Id),
      ),
      player2: buildLiveMatchSideData(
        getTargetPlayer(battle, player2Id),
        getOwnFieldSource(battle, player2Id, game.player1Id),
      ),
    };
  } catch {
    return undefined;
  }
}
