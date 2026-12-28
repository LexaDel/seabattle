import type {
  GameAuditAccumulator,
  GameAuditAccumulatorOptions,
  GameAuditExample,
  GameAuditReport,
  LegacyGameCategory,
  LegacyGameRecord,
  LegacyGameStatus,
} from './model.js';

import { classifyLegacyGame } from './classifyLegacyGame.js';
import { LEGACY_GAME_CATEGORIES } from './constants.js';

export function createGameAuditAccumulator(
  now = new Date(),
  options: GameAuditAccumulatorOptions = {},
): GameAuditAccumulator {
  const maxExamplesPerCategory = options.maxExamplesPerCategory ?? 3;

  if (!Number.isInteger(maxExamplesPerCategory) || maxExamplesPerCategory < 0) {
    throw new RangeError('maxExamplesPerCategory must be a non-negative integer');
  }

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
  const reasonsByCategory: Record<LegacyGameCategory, Record<string, number>> = {
    eligible: {},
    'skip-unfinished': {},
    'skip-incomplete': {},
    conflict: {},
  };
  const exampleMaps: Record<LegacyGameCategory, Map<string, GameAuditExample>> = {
    eligible: new Map(),
    'skip-unfinished': new Map(),
    'skip-incomplete': new Map(),
    conflict: new Map(),
  };
  const finishedByMonth: Record<string, number> = {};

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

      const month = formatMonth(game.finishedAt);
      finishedByMonth[month] = (finishedByMonth[month] ?? 0) + 1;
    }

    const result = classifyLegacyGame(game, now);
    const categoryReasons = reasonsByCategory[result.category];
    const categoryExamples = exampleMaps[result.category];
    const signature = result.reasons.length > 0 ? result.reasons.join('+') : 'none';

    for (const reason of result.reasons) {
      reasons[reason] = (reasons[reason] ?? 0) + 1;
      categoryReasons[reason] = (categoryReasons[reason] ?? 0) + 1;
    }

    if (categoryExamples.size < maxExamplesPerCategory && !categoryExamples.has(signature)) {
      categoryExamples.set(signature, {
        category: result.category,
        status: game.status,
        reasons: [...result.reasons],
        durationSec: result.durationSec,
      });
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

  const toReport = (reportOptions?: { generatedAt?: Date }): GameAuditReport => {
    const generatedAt = reportOptions?.generatedAt ?? now;
    const sortedMonths = Object.entries(finishedByMonth).toSorted(([left], [right]) => left.localeCompare(right));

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
      timeDistribution: {
        byMonth: Object.fromEntries(sortedMonths),
      },
      classification: { ...classification },
      durations: {
        eligibleWithDuration,
        eligibleWithoutStart,
      },
      reasons: { ...reasons },
      reasonsByCategory: {
        eligible: { ...reasonsByCategory.eligible },
        'skip-unfinished': { ...reasonsByCategory['skip-unfinished'] },
        'skip-incomplete': { ...reasonsByCategory['skip-incomplete'] },
        conflict: { ...reasonsByCategory.conflict },
      },
      examples: LEGACY_GAME_CATEGORIES.flatMap((category) => [...exampleMaps[category].values()]),
    };
  };

  return { add, toReport };
}

function formatMonth(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
