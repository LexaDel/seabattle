import type { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import type { LegacyGameRecord } from '../../analytics/gameAudit/index.js';
import type { ExistingMatchRecord, LegacyMatchPlan } from '../plan/index.js';
import type {
  BackfillCheckpointState,
  BackfillCheckpointStatus,
  BackfillStore,
  BackfillTransaction,
} from '../runner/index.js';

import { assertKnownStatus } from '../../analytics/gameAudit/index.js';
import { BACKFILL_CHECKPOINT_STATUSES } from '../runner/index.js';

const TRANSACTION_MAX_WAIT_MS = 5_000;
const TRANSACTION_TIMEOUT_MS = 30_000;

interface BackfillCheckpointRow {
  jobName: string;
  cursor: string | null;
  status: string;
  batchSize: number;
  processed: number;
  skipped: number;
  conflicts: number;
  startedAt: Date | null;
  finishedAt: Date | null;
  lastError: string | null;
}

export function createPrismaBackfillStore(client: PrismaClient): BackfillStore {
  return {
    async getCheckpoint(jobName) {
      const checkpoint = await client.backfillCheckpoint.findUnique({ where: { jobName } });

      return checkpoint ? mapCheckpoint(checkpoint) : null;
    },
    async saveCheckpoint(checkpoint) {
      await client.backfillCheckpoint.upsert(buildCheckpointUpsertArgs(checkpoint));
    },
    runBatchTransaction(operation) {
      return client.$transaction((tx) => operation(createPrismaBackfillTransaction(tx)), {
        maxWait: TRANSACTION_MAX_WAIT_MS,
        timeout: TRANSACTION_TIMEOUT_MS,
      });
    },
  };
}

function createPrismaBackfillTransaction(tx: Prisma.TransactionClient): BackfillTransaction {
  return {
    async fetchGamesBatch(cursor, limit) {
      const games = await tx.game.findMany({
        where: cursor === null ? undefined : { id: { gt: cursor } },
        orderBy: { id: 'asc' },
        take: limit,
        select: {
          id: true,
          status: true,
          player1Id: true,
          player2Id: true,
          winnerId: true,
          startedAt: true,
          finishedAt: true,
        },
      });

      return games.map(mapGame);
    },
    async findMatchesByGameIds(gameIds) {
      const matches = await tx.match.findMany({
        where: { gameId: { in: gameIds }, mode: 'ONLINE' },
        select: {
          id: true,
          gameId: true,
          mode: true,
          status: true,
          source: true,
          startedAt: true,
          finishedAt: true,
          durationSec: true,
          dataVersion: true,
          participants: {
            select: {
              userId: true,
              side: true,
              result: true,
            },
          },
        },
      });

      return matches.map((match): ExistingMatchRecord => {
        if (match.gameId === null || match.mode !== 'ONLINE') {
          throw new Error('Backfill store expected ONLINE match with gameId');
        }

        return {
          id: match.id,
          gameId: match.gameId,
          mode: match.mode,
          status: match.status,
          source: match.source,
          startedAt: match.startedAt,
          finishedAt: match.finishedAt,
          durationSec: match.durationSec,
          dataVersion: match.dataVersion,
          participants: match.participants.map((participant) => ({
            userId: participant.userId,
            side: participant.side,
            result: participant.result,
          })),
        };
      });
    },
    async createLegacyMatch(plan) {
      await tx.match.create({
        data: buildLegacyMatchCreateData(plan),
      });
    },
    async saveCheckpoint(checkpoint) {
      await tx.backfillCheckpoint.upsert(buildCheckpointUpsertArgs(checkpoint));
    },
  };
}

function buildLegacyMatchCreateData(plan: LegacyMatchPlan): Prisma.MatchCreateInput {
  return {
    game: {
      connect: { id: plan.gameId },
    },
    mode: plan.mode,
    status: plan.status,
    startedAt: plan.startedAt,
    finishedAt: plan.finishedAt,
    durationSec: plan.durationSec,
    dataVersion: plan.dataVersion,
    source: plan.source,
    participants: {
      create: plan.participants.map((participant): Prisma.MatchParticipantCreateWithoutMatchInput => ({
        user: {
          connect: { id: participant.userId },
        },
        side: participant.side,
        result: participant.result,
        shots: participant.shots,
        hits: participant.hits,
        misses: participant.misses,
        ratingEligible: participant.ratingEligible,
        ratingBefore: participant.ratingBefore,
        ratingAfter: participant.ratingAfter,
        ratingDelta: participant.ratingDelta,
        finishedAt: participant.finishedAt,
        hasShots: participant.hasShots,
        hasShipStats: participant.hasShipStats,
        hasBoards: participant.hasBoards,
        hasRating: participant.hasRating,
      })),
    },
  };
}

function buildCheckpointUpsertArgs(checkpoint: BackfillCheckpointState) {
  const data = {
    cursor: checkpoint.cursor,
    status: checkpoint.status,
    batchSize: checkpoint.batchSize,
    processed: checkpoint.processed,
    skipped: checkpoint.skipped,
    conflicts: checkpoint.conflicts,
    startedAt: checkpoint.startedAt,
    finishedAt: checkpoint.finishedAt,
    lastError: checkpoint.lastError,
  };

  return {
    where: { jobName: checkpoint.jobName },
    create: {
      jobName: checkpoint.jobName,
      ...data,
    },
    update: data,
  };
}

function mapCheckpoint(row: BackfillCheckpointRow): BackfillCheckpointState {
  if (!isCheckpointStatus(row.status)) {
    throw new Error('Unknown backfill checkpoint status');
  }

  return {
    jobName: row.jobName,
    cursor: row.cursor,
    status: row.status,
    batchSize: row.batchSize,
    processed: row.processed,
    skipped: row.skipped,
    conflicts: row.conflicts,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    lastError: row.lastError,
  };
}

function isCheckpointStatus(value: string): value is BackfillCheckpointStatus {
  return BACKFILL_CHECKPOINT_STATUSES.includes(value as BackfillCheckpointStatus);
}

function mapGame(game: {
  id: string;
  status: string;
  player1Id: string;
  player2Id: string | null;
  winnerId: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}): LegacyGameRecord {
  if (!assertKnownStatus(game.status)) {
    throw new Error(`Unexpected game status: ${game.status}`);
  }

  return {
    id: game.id,
    status: game.status,
    player1Id: game.player1Id,
    player2Id: game.player2Id,
    winnerId: game.winnerId,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
  };
}
