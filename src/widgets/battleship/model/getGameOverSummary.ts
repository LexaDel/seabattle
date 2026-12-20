import type { BattleShipGameView, BattleShipPlayerView } from './types';

import { countFieldHits, getBattleStatusStats } from './getBattleStatusStats';

export type GameOverOutcome = 'win' | 'loss' | 'neutral';

export interface GameOverStat {
  label: string;
  value: number | string;
}

export interface GameOverSummary {
  outcome: GameOverOutcome;
  hasWinner: boolean;
  winnerName?: string;
  stats: GameOverStat[];
}

const findUniquePlayer = (
  players: BattleShipPlayerView[],
  playerId: string | null | undefined,
): BattleShipPlayerView | undefined => {
  if (playerId === null || playerId === undefined) {
    return undefined;
  }

  const matches = players.filter((player) => player.id === playerId);

  return matches.length === 1 ? matches[0] : undefined;
};

const hasDuplicateIds = (players: BattleShipPlayerView[]): boolean =>
  new Set(players.map((player) => player.id)).size !== players.length;

const isOnlineView = (gameView: BattleShipGameView): boolean =>
  gameView.ownField !== undefined && gameView.enemyField !== undefined;

const resolvePerspective = (
  gameView: BattleShipGameView,
  perspectivePlayerId: string | undefined,
): BattleShipPlayerView | undefined => {
  if (perspectivePlayerId !== undefined) {
    return findUniquePlayer(gameView.players, perspectivePlayerId);
  }

  if (isOnlineView(gameView)) {
    return undefined;
  }

  const humanPlayers = gameView.players.filter((player) => player.isPC !== true);
  const computerPlayers = gameView.players.filter((player) => player.isPC === true);

  if (humanPlayers.length === 1 && computerPlayers.length > 0) {
    return humanPlayers[0];
  }

  return undefined;
};

const getOutcome = (
  gameView: BattleShipGameView,
  perspectivePlayer: BattleShipPlayerView | undefined,
  winner: BattleShipPlayerView | undefined,
  hasAmbiguousIds: boolean,
): GameOverOutcome => {
  if (
    gameView.winnerId === null ||
    perspectivePlayer === undefined ||
    winner === undefined ||
    hasAmbiguousIds
  ) {
    return 'neutral';
  }

  return gameView.winnerId === perspectivePlayer.id ? 'win' : 'loss';
};

const getOnlineStats = (
  gameView: BattleShipGameView,
  perspectivePlayer: BattleShipPlayerView,
): GameOverStat[] => {
  const statusStats = getBattleStatusStats(gameView, perspectivePlayer.id);
  const stats: GameOverStat[] = [
    { label: 'Попаданий', value: statusStats.hits },
    { label: 'Промахов', value: statusStats.misses },
  ];

  if (statusStats.accuracy !== null) {
    stats.push({ label: 'Точность', value: `${statusStats.accuracy}%` });
  }

  stats.push({ label: 'Потоплено', value: perspectivePlayer.kills });

  return stats;
};

const getLocalStats = (perspectivePlayer: BattleShipPlayerView): GameOverStat[] => {
  const stats: GameOverStat[] = [];

  if (perspectivePlayer.field !== undefined) {
    const hits = countFieldHits(perspectivePlayer.field);
    const misses = perspectivePlayer.misses;
    const shots = hits + misses;

    stats.push({ label: 'Попаданий', value: hits });
    stats.push({ label: 'Промахов', value: misses });

    if (shots > 0) {
      stats.push({ label: 'Точность', value: `${Math.round((100 * hits) / shots)}%` });
    }
  } else {
    stats.push({ label: 'Промахов', value: perspectivePlayer.misses });
  }

  stats.push({ label: 'Потоплено', value: perspectivePlayer.kills });

  return stats;
};

export function getGameOverSummary(
  gameView: BattleShipGameView,
  perspectivePlayerId?: string,
): GameOverSummary {
  const hasAmbiguousIds = hasDuplicateIds(gameView.players);
  const perspectivePlayer = resolvePerspective(gameView, perspectivePlayerId);
  const winner = findUniquePlayer(gameView.players, gameView.winnerId);
  const outcome = getOutcome(gameView, perspectivePlayer, winner, hasAmbiguousIds);
  const hasWinner = gameView.winnerId !== null;

  let stats: GameOverStat[] = [];

  if (perspectivePlayer !== undefined && !hasAmbiguousIds) {
    stats = isOnlineView(gameView)
      ? getOnlineStats(gameView, perspectivePlayer)
      : getLocalStats(perspectivePlayer);
  }

  return {
    outcome,
    hasWinner,
    ...(winner === undefined ? {} : { winnerName: winner.name }),
    stats,
  };
}
