import type { BattleShipGameView, BattleShipPlayerView } from './types';

import { getBattleStatusStats } from './getBattleStatusStats';

type Translate = (key: string, values?: Record<string, string | number>) => string;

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

const resolvePerspective = (
  gameView: BattleShipGameView,
  perspectivePlayerId: string | undefined,
): BattleShipPlayerView | undefined => {
  if (perspectivePlayerId !== undefined) {
    return findUniquePlayer(gameView.players, perspectivePlayerId);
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
  if (gameView.winnerId === null || perspectivePlayer === undefined || winner === undefined || hasAmbiguousIds) {
    return 'neutral';
  }

  return gameView.winnerId === perspectivePlayer.id ? 'win' : 'loss';
};

const getStats = (
  gameView: BattleShipGameView,
  perspectivePlayer: BattleShipPlayerView,
  t: Translate,
): GameOverStat[] => {
  const statusStats = getBattleStatusStats(gameView, perspectivePlayer.id);
  const stats: GameOverStat[] = [
    { label: t('game.gameOver.stat.hits'), value: statusStats.hits },
    { label: t('game.gameOver.stat.misses'), value: statusStats.misses },
  ];

  if (statusStats.accuracy !== null) {
    stats.push({ label: t('game.gameOver.stat.accuracy'), value: `${statusStats.accuracy}%` });
  }

  stats.push({ label: t('game.gameOver.stat.sunk'), value: perspectivePlayer.kills });

  return stats;
};

export function getGameOverSummary(
  gameView: BattleShipGameView,
  perspectivePlayerId: string | undefined,
  t: Translate,
): GameOverSummary {
  const hasAmbiguousIds = hasDuplicateIds(gameView.players);
  const perspectivePlayer = resolvePerspective(gameView, perspectivePlayerId);
  const winner = findUniquePlayer(gameView.players, gameView.winnerId);
  const outcome = getOutcome(gameView, perspectivePlayer, winner, hasAmbiguousIds);
  const hasWinner = gameView.winnerId !== null;

  let stats: GameOverStat[] = [];

  if (perspectivePlayer !== undefined && !hasAmbiguousIds) {
    stats = getStats(gameView, perspectivePlayer, t);
  }

  return {
    outcome,
    hasWinner,
    ...(winner === undefined ? {} : { winnerName: winner.name }),
    stats,
  };
}
