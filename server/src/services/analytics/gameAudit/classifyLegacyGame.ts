import type { LegacyGameClassification, LegacyGameRecord } from './model.js';

export function classifyLegacyGame(game: LegacyGameRecord, now = new Date()): LegacyGameClassification {
  if (game.status === 'PENDING' || game.status === 'IN_PROGRESS') {
    return {
      category: 'skip-unfinished',
      reasons: [`status_${game.status.toLowerCase()}`],
      durationSec: null,
    };
  }

  const conflictReasons: string[] = [];

  if (game.player2Id !== null && game.player2Id === game.player1Id) {
    conflictReasons.push('duplicate_participant');
  }

  if (game.winnerId !== null && game.winnerId !== game.player1Id && game.winnerId !== game.player2Id) {
    conflictReasons.push('winner_not_participant');
  }

  if (game.startedAt && game.finishedAt && game.finishedAt.getTime() < game.startedAt.getTime()) {
    conflictReasons.push('finished_before_started');
  }

  if (game.finishedAt && game.finishedAt.getTime() > now.getTime()) {
    conflictReasons.push('finished_in_future');
  }

  if (conflictReasons.length > 0) {
    return {
      category: 'conflict',
      reasons: conflictReasons,
      durationSec: null,
    };
  }

  const incompleteReasons: string[] = [];

  if (game.player2Id === null) {
    incompleteReasons.push('missing_player2');
  }

  if (game.winnerId === null) {
    incompleteReasons.push('missing_winner');
  }

  if (game.finishedAt === null) {
    incompleteReasons.push('missing_finished_at');
  }

  if (incompleteReasons.length > 0) {
    return {
      category: 'skip-incomplete',
      reasons: incompleteReasons,
      durationSec: null,
    };
  }

  if (!game.startedAt) {
    return {
      category: 'eligible',
      reasons: [],
      durationSec: null,
    };
  }

  const durationSec = Math.max(0, Math.floor((game.finishedAt!.getTime() - game.startedAt.getTime()) / 1000));

  return {
    category: 'eligible',
    reasons: [],
    durationSec,
  };
}
