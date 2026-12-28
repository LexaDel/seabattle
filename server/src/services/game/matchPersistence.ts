import type { Prisma } from '../../generated/prisma/client.js';
import type { GameWithPlayers } from './game.model.js';
import type { LiveMatchData } from './liveMatch.js';

import { ApiError } from '../../utils/ApiError.js';
import { calculateRatingDeltas, INITIAL_RATING, isRatingEligible } from '../rating/rating.js';
import { MATCH_BOARD_SNAPSHOT_VERSION, MATCH_DATA_VERSION } from './liveMatch.js';

export type MatchCompletionStatus = 'FINISHED' | 'FORFEITED';

export interface PersistCompletedMatchInput {
  game: GameWithPlayers;
  winnerId: string;
  status: MatchCompletionStatus;
  finishedAt: Date;
  liveData: LiveMatchData;
}

export async function persistCompletedMatch(
  tx: Prisma.TransactionClient,
  input: PersistCompletedMatchInput,
): Promise<void> {
  const { game, winnerId, status, finishedAt, liveData } = input;
  const player2Id = game.player2Id;

  if (player2Id === null) {
    throw new ApiError('Game needs two players', 400);
  }

  const ratingEligible = isRatingEligible({
    mode: 'ONLINE',
    status,
    player1Id: game.player1Id,
    player2Id,
    winnerId,
  });
  const ratingChanges = new Map<string, { before: number; delta: number; after: number }>();

  if (ratingEligible) {
    const player1State = await tx.ratingState.findUnique({
      where: { userId: game.player1Id },
    });
    const player2State = await tx.ratingState.findUnique({
      where: { userId: player2Id },
    });
    const player1Before = player1State?.rating ?? INITIAL_RATING;
    const player2Before = player2State?.rating ?? INITIAL_RATING;
    const player1Won = winnerId === game.player1Id;
    const { winnerDelta, loserDelta } = calculateRatingDeltas(
      player1Won ? player1Before : player2Before,
      player1Won ? player2Before : player1Before,
    );
    const player1Delta = player1Won ? winnerDelta : loserDelta;
    const player2Delta = player1Won ? loserDelta : winnerDelta;

    ratingChanges.set(game.player1Id, {
      before: player1Before,
      delta: player1Delta,
      after: player1Before + player1Delta,
    });
    ratingChanges.set(player2Id, {
      before: player2Before,
      delta: player2Delta,
      after: player2Before + player2Delta,
    });
  }

  const participantData = (
    userId: string,
    side: 'PLAYER1' | 'PLAYER2',
    sideData: LiveMatchData['player1'],
  ): Prisma.MatchParticipantUncheckedCreateWithoutMatchInput => {
    const ratingChange = ratingChanges.get(userId);

    return {
      userId,
      side,
      result: userId === winnerId ? 'WIN' : 'LOSS',
      shots: sideData.shots,
      hits: sideData.hits,
      misses: sideData.misses,
      ratingEligible,
      ratingBefore: ratingChange?.before ?? null,
      ratingAfter: ratingChange?.after ?? null,
      ratingDelta: ratingChange?.delta ?? null,
      finishedAt,
      hasShots: true,
      hasShipStats: true,
      hasBoards: true,
      hasRating: ratingChange !== undefined,
      shipStats: {
        create: sideData.shipStats.map((stat) => ({
          shipSize: stat.shipSize,
          count: stat.count,
        })),
      },
      snapshot: {
        create: {
          fieldOwnerSide: side,
          schemaVersion: MATCH_BOARD_SNAPSHOT_VERSION,
          board: sideData.board as Prisma.InputJsonValue,
        },
      },
    };
  };

  const ratingChangesCreate = [...ratingChanges.entries()].map(([userId, change]) => ({
    userId,
    before: change.before,
    delta: change.delta,
    after: change.after,
  }));

  await tx.match.create({
    data: {
      gameId: game.id,
      mode: 'ONLINE',
      status,
      startedAt: game.startedAt,
      finishedAt,
      durationSec: calculateDurationSec(game.startedAt, finishedAt),
      dataVersion: MATCH_DATA_VERSION,
      source: 'LIVE',
      participants: {
        create: [
          participantData(game.player1Id, 'PLAYER1', liveData.player1),
          participantData(player2Id, 'PLAYER2', liveData.player2),
        ],
      },
      ...(ratingChangesCreate.length > 0
        ? {
            ratingChanges: {
              create: ratingChangesCreate,
            },
          }
        : {}),
    },
  });

  for (const [userId, change] of ratingChanges) {
    await tx.ratingState.upsert({
      where: { userId },
      create: { userId, rating: change.after },
      update: { rating: change.after },
    });
  }
}

export async function incrementUserStats(
  tx: Prisma.TransactionClient,
  winnerId: string,
  loserId: string,
): Promise<void> {
  await tx.user.update({
    where: { id: winnerId },
    data: { wins: { increment: 1 } },
  });

  await tx.user.update({
    where: { id: loserId },
    data: { losses: { increment: 1 } },
  });
}

function calculateDurationSec(startedAt: Date | null, finishedAt: Date): number | null {
  if (!startedAt) {
    return null;
  }

  return Math.max(0, Math.floor((finishedAt.getTime() - startedAt.getTime()) / 1000));
}
