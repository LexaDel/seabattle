export type LegacyGameStatus = 'PENDING' | 'IN_PROGRESS' | 'FINISHED' | 'FORFEITED';

export type LegacyGameCategory = 'eligible' | 'skip-unfinished' | 'skip-incomplete' | 'conflict';

export interface LegacyGameRecord {
  id: string;
  status: LegacyGameStatus;
  player1Id: string;
  player2Id: string | null;
  winnerId: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface LegacyGameClassification {
  category: LegacyGameCategory;
  reasons: string[];
  durationSec: number | null;
}

export interface GameAuditReport {
  generatedAt: string;
  readOnly: true;
  totals: {
    games: number;
    byStatus: Record<LegacyGameStatus, number>;
  };
  dataQuality: {
    missingPlayer2Id: number;
    missingWinnerId: number;
    missingStartedAt: number;
    missingFinishedAt: number;
  };
  dateRange: {
    earliestFinishedAt: string | null;
    latestFinishedAt: string | null;
  };
  classification: {
    eligible: number;
    skipUnfinished: number;
    skipIncomplete: number;
    conflict: number;
  };
  durations: {
    eligibleWithDuration: number;
    eligibleWithoutStart: number;
  };
  reasons: Record<string, number>;
}

export interface GameAuditAccumulator {
  add: (game: LegacyGameRecord) => void;
  toReport: (options?: { generatedAt?: Date }) => GameAuditReport;
}

const STATUSES: LegacyGameStatus[] = ['PENDING', 'IN_PROGRESS', 'FINISHED', 'FORFEITED'];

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

export function createGameAuditAccumulator(now = new Date()): GameAuditAccumulator {
  const byStatus: Record<LegacyGameStatus, number> = {
    PENDING: 0,
    IN_PROGRESS: 0,
    FINISHED: 0,
    FORFEITED: 0,
  };

  const classification: GameAuditReport['classification'] = {
    eligible: 0,
    skipUnfinished: 0,
    skipIncomplete: 0,
    conflict: 0,
  };

  const reasons: Record<string, number> = {};

  let games = 0;
  let missingPlayer2Id = 0;
  let missingWinnerId = 0;
  let missingStartedAt = 0;
  let missingFinishedAt = 0;
  let earliestFinishedAt: Date | null = null;
  let latestFinishedAt: Date | null = null;
  let eligibleWithDuration = 0;
  let eligibleWithoutStart = 0;

  const add = (game: LegacyGameRecord): void => {
    games += 1;
    byStatus[game.status] += 1;

    if (game.player2Id === null) {
      missingPlayer2Id += 1;
    }

    if (game.winnerId === null) {
      missingWinnerId += 1;
    }

    if (game.startedAt === null) {
      missingStartedAt += 1;
    }

    if (game.finishedAt === null) {
      missingFinishedAt += 1;
    } else {
      if (!earliestFinishedAt || game.finishedAt < earliestFinishedAt) {
        earliestFinishedAt = game.finishedAt;
      }

      if (!latestFinishedAt || game.finishedAt > latestFinishedAt) {
        latestFinishedAt = game.finishedAt;
      }
    }

    const result = classifyLegacyGame(game, now);

    for (const reason of result.reasons) {
      reasons[reason] = (reasons[reason] ?? 0) + 1;
    }

    switch (result.category) {
      case 'eligible':
        classification.eligible += 1;

        if (result.durationSec !== null) {
          eligibleWithDuration += 1;
        } else {
          eligibleWithoutStart += 1;
        }
        break;
      case 'skip-unfinished':
        classification.skipUnfinished += 1;
        break;
      case 'skip-incomplete':
        classification.skipIncomplete += 1;
        break;
      case 'conflict':
        classification.conflict += 1;
        break;
    }
  };

  const toReport = (options?: { generatedAt?: Date }): GameAuditReport => {
    const generatedAt = options?.generatedAt ?? now;

    return {
      generatedAt: generatedAt.toISOString(),
      readOnly: true,
      totals: {
        games,
        byStatus: { ...byStatus },
      },
      dataQuality: {
        missingPlayer2Id,
        missingWinnerId,
        missingStartedAt,
        missingFinishedAt,
      },
      dateRange: {
        earliestFinishedAt: earliestFinishedAt?.toISOString() ?? null,
        latestFinishedAt: latestFinishedAt?.toISOString() ?? null,
      },
      classification: { ...classification },
      durations: {
        eligibleWithDuration,
        eligibleWithoutStart,
      },
      reasons: { ...reasons },
    };
  };

  return { add, toReport };
}

export function assertKnownStatus(status: string): status is LegacyGameStatus {
  return STATUSES.includes(status as LegacyGameStatus);
}
