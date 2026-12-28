import type { BackfillCheckpointState, BatchTransactionResult, BackfillTransaction } from './model.js';

import { createLegacyMatchPlan, evaluateExistingMatch } from '../plan/index.js';

export interface ProcessBatchInput {
  baseCheckpoint: BackfillCheckpointState;
  batchNumber: number;
  batchSize: number;
  batchStartedAt: Date;
  now: () => Date;
}

export async function processBatchTransaction(
  tx: BackfillTransaction,
  input: ProcessBatchInput,
): Promise<BatchTransactionResult> {
  const { baseCheckpoint, batchNumber, batchSize, batchStartedAt, now } = input;
  const games = await tx.fetchGamesBatch(baseCheckpoint.cursor, batchSize);

  if (games.length === 0) {
    const completedCheckpoint: BackfillCheckpointState = {
      ...baseCheckpoint,
      status: 'COMPLETED',
      finishedAt: now(),
      lastError: null,
    };

    await tx.saveCheckpoint(completedCheckpoint);

    return {
      empty: true,
      checkpoint: completedCheckpoint,
      batch: null,
      reasons: {},
    };
  }

  const batchNow = now();
  const plans = games.map((game) => createLegacyMatchPlan(game, batchNow));
  const eligibleGameIds = plans.filter((plan) => plan.category === 'eligible').map((plan) => plan.gameId);
  const existingMatches = await tx.findMatchesByGameIds(eligibleGameIds);
  const existingByGameId = new Map(existingMatches.map((match) => [match.gameId, match]));
  const reasons: Record<string, number> = {};
  let processed = 0;
  let skipped = 0;
  let conflicts = 0;

  for (const plan of plans) {
    if (plan.category !== 'eligible') {
      if (plan.category === 'conflict') {
        conflicts += 1;
      } else {
        skipped += 1;
      }

      for (const reason of plan.reasons) {
        incrementReason(reasons, reason);
      }
      continue;
    }

    const existingMatch = existingByGameId.get(plan.gameId);

    if (existingMatch) {
      const decision = evaluateExistingMatch(plan.match, existingMatch);

      if (decision.action === 'skip') {
        skipped += 1;
        incrementReason(reasons, decision.reason);
      } else {
        conflicts += 1;

        for (const reason of decision.reasons) {
          incrementReason(reasons, reason);
        }
      }
      continue;
    }

    await tx.createLegacyMatch(plan.match);
    processed += 1;
  }

  const nextCheckpoint: BackfillCheckpointState = {
    ...baseCheckpoint,
    cursor: games[games.length - 1].id,
    processed: baseCheckpoint.processed + processed,
    skipped: baseCheckpoint.skipped + skipped,
    conflicts: baseCheckpoint.conflicts + conflicts,
  };

  await tx.saveCheckpoint(nextCheckpoint);

  const batchFinishedAt = now();

  return {
    empty: false,
    checkpoint: nextCheckpoint,
    batch: {
      batchNumber,
      games: games.length,
      processed,
      skipped,
      conflicts,
      reasons,
      cursor: nextCheckpoint.cursor,
      startedAt: batchStartedAt.toISOString(),
      finishedAt: batchFinishedAt.toISOString(),
      durationMs: Math.max(0, batchFinishedAt.getTime() - batchStartedAt.getTime()),
    },
    reasons,
  };
}

function incrementReason(reasons: Record<string, number>, reason: string): void {
  reasons[reason] = (reasons[reason] ?? 0) + 1;
}
