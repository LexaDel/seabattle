import { ERROR_CODES } from '@seabattle/game-protocol';

import type { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import type { AiMatchCompletionInput } from '../../../validation/analytics.schema.js';

import { prisma as defaultPrisma } from '../../../prisma.js';
import { ApiError } from '../../../utils/ApiError.js';
import { isUniqueConstraintError } from '../../../utils/isUniqueConstraintError.js';
import { MATCH_BOARD_SNAPSHOT_VERSION, MATCH_DATA_VERSION } from '../../game/liveMatch.js';

export interface ReportAiMatchResult {
  id: string;
  created: boolean;
}

const existingMatchSelect = {
  id: true,
  participants: {
    select: { userId: true },
  },
} as const;

/**
 * Persists a client-completed local AI match for a verified user.
 * Non-ranked by design: no RatingState/RatingChange rows and no users.wins/losses increments.
 * Idempotent by globally unique clientMatchId scoped to the reporting user.
 */
export async function reportAiMatch(
  userId: string,
  input: AiMatchCompletionInput,
  client: PrismaClient = defaultPrisma,
): Promise<ReportAiMatchResult> {
  try {
    return await client.$transaction((tx) => runReportAiMatch(tx, userId, input));
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }

    const existing = await client.match.findUnique({
      where: { clientMatchId: input.clientMatchId },
      select: existingMatchSelect,
    });

    if (existing && existing.participants.some((participant) => participant.userId === userId)) {
      return { id: existing.id, created: false };
    }

    throw new ApiError('Match already exists', 409, ERROR_CODES.CONFLICT);
  }
}

async function runReportAiMatch(
  tx: Prisma.TransactionClient,
  userId: string,
  input: AiMatchCompletionInput,
): Promise<ReportAiMatchResult> {
  const existing = await tx.match.findUnique({
    where: { clientMatchId: input.clientMatchId },
    select: existingMatchSelect,
  });

  if (existing) {
    if (existing.participants.some((participant) => participant.userId === userId)) {
      return { id: existing.id, created: false };
    }

    throw new ApiError('Match already exists', 409, ERROR_CODES.CONFLICT);
  }

  const startedAt = new Date(input.startedAt);
  const finishedAt = new Date(input.finishedAt);
  const durationSec = Math.max(0, Math.floor((finishedAt.getTime() - startedAt.getTime()) / 1000));
  const created = await tx.match.create({
    data: {
      gameId: null,
      clientMatchId: input.clientMatchId,
      mode: 'AI',
      status: 'FINISHED',
      startedAt,
      finishedAt,
      durationSec,
      dataVersion: MATCH_DATA_VERSION,
      source: 'LIVE',
      aiDifficulty: input.aiDifficulty,
      aiSide: input.ai as unknown as Prisma.InputJsonValue,
      participants: {
        create: [
          {
            userId,
            side: 'PLAYER1',
            result: input.result === 'win' ? 'WIN' : 'LOSS',
            shots: input.you.shots,
            hits: input.you.hits,
            misses: input.you.misses,
            ratingEligible: false,
            ratingBefore: null,
            ratingAfter: null,
            ratingDelta: null,
            finishedAt,
            hasShots: true,
            hasShipStats: true,
            hasBoards: true,
            hasRating: false,
            shipStats: {
              create: input.you.shipStats.map((stat) => ({
                shipSize: stat.shipSize,
                count: stat.count,
              })),
            },
            snapshot: {
              create: {
                fieldOwnerSide: 'PLAYER1',
                schemaVersion: MATCH_BOARD_SNAPSHOT_VERSION,
                board: input.you.board as unknown as Prisma.InputJsonValue,
              },
            },
          },
        ],
      },
    },
    select: { id: true },
  });

  return { id: created.id, created: true };
}
