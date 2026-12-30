import type { PrismaClient } from '../../../generated/prisma/client.js';
import type { LegacyGameRecord } from '../../analytics/gameAudit/index.js';
import type {
  ReconciliationBatchSource,
  ReconciliationGameRecord,
  ReconciliationMatchParticipantRecord,
  ReconciliationMatchRecord,
  ReconciliationUserRecord,
} from '../reconciliation/index.js';

import { assertKnownStatus } from '../../analytics/gameAudit/index.js';

interface GameRow {
  id: string;
  status: string;
  player1Id: string;
  player2Id: string | null;
  winnerId: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

interface MatchParticipantRow {
  userId: string;
  side: 'PLAYER1' | 'PLAYER2';
  result: 'WIN' | 'LOSS';
  shots: number | null;
  hits: number | null;
  misses: number | null;
  ratingEligible: boolean;
  ratingBefore: number | null;
  ratingAfter: number | null;
  ratingDelta: number | null;
  finishedAt: Date;
  hasShots: boolean;
  hasShipStats: boolean;
  hasBoards: boolean;
  hasRating: boolean;
  shipStats: { shipSize: number }[];
  snapshot: { fieldOwnerSide: 'PLAYER1' | 'PLAYER2'; schemaVersion: number } | null;
}

interface MatchRow {
  id: string;
  gameId: string | null;
  mode: string;
  status: 'FINISHED' | 'FORFEITED';
  startedAt: Date | null;
  finishedAt: Date;
  durationSec: number | null;
  dataVersion: number;
  source: 'LIVE' | 'BACKFILL';
  game: GameRow | null;
  participants: MatchParticipantRow[];
  ratingChanges: { userId: string; before: number; delta: number; after: number }[];
}

export function createPrismaReconciliationSource(client: PrismaClient): ReconciliationBatchSource {
  return {
    async readGamesBatch(cursor, limit) {
      const games = await client.game.findMany({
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
          match: {
            select: { id: true },
          },
        },
      });

      return games.map((game): ReconciliationGameRecord => ({
        ...mapGameRow(game),
        hasMatch: game.match !== null,
      }));
    },
    async readMatchesBatch(cursor, limit) {
      const matches = await client.match.findMany({
        where: cursor === null ? { mode: 'ONLINE' } : { mode: 'ONLINE', id: { gt: cursor } },
        orderBy: { id: 'asc' },
        take: limit,
        select: {
          id: true,
          gameId: true,
          mode: true,
          status: true,
          startedAt: true,
          finishedAt: true,
          durationSec: true,
          dataVersion: true,
          source: true,
          game: {
            select: {
              id: true,
              status: true,
              player1Id: true,
              player2Id: true,
              winnerId: true,
              startedAt: true,
              finishedAt: true,
            },
          },
          participants: {
            select: {
              userId: true,
              side: true,
              result: true,
              shots: true,
              hits: true,
              misses: true,
              ratingEligible: true,
              ratingBefore: true,
              ratingAfter: true,
              ratingDelta: true,
              finishedAt: true,
              hasShots: true,
              hasShipStats: true,
              hasBoards: true,
              hasRating: true,
              shipStats: {
                select: { shipSize: true },
              },
              snapshot: {
                select: {
                  fieldOwnerSide: true,
                  schemaVersion: true,
                },
              },
            },
          },
          ratingChanges: {
            select: {
              userId: true,
              before: true,
              delta: true,
              after: true,
            },
          },
        },
      });

      return matches.map(mapMatchRow);
    },
    async readUsersBatch(cursor, limit) {
      const users = await client.user.findMany({
        where: cursor === null ? undefined : { id: { gt: cursor } },
        orderBy: { id: 'asc' },
        take: limit,
        select: {
          id: true,
          wins: true,
          losses: true,
        },
      });

      return users.map((user): ReconciliationUserRecord => ({ id: user.id, wins: user.wins, losses: user.losses }));
    },
  };
}

function mapGameRow(game: GameRow): LegacyGameRecord {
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

function mapMatchRow(match: MatchRow): ReconciliationMatchRecord {
  if (match.gameId === null || match.mode !== 'ONLINE' || match.game === null) {
    throw new Error('Backfill reconciliation source expected ONLINE match with a Game row');
  }

  return {
    id: match.id,
    gameId: match.gameId,
    mode: match.mode,
    status: match.status,
    startedAt: match.startedAt,
    finishedAt: match.finishedAt,
    durationSec: match.durationSec,
    dataVersion: match.dataVersion,
    source: match.source,
    game: mapGameRow(match.game),
    participants: match.participants.map((participant): ReconciliationMatchParticipantRecord => ({
      userId: participant.userId,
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
      shipStatSizes: participant.shipStats.map((stat) => stat.shipSize),
      snapshot: participant.snapshot
        ? {
            fieldOwnerSide: participant.snapshot.fieldOwnerSide,
            schemaVersion: participant.snapshot.schemaVersion,
          }
        : null,
    })),
    ratingChanges: match.ratingChanges.map((change) => ({
      userId: change.userId,
      before: change.before,
      delta: change.delta,
      after: change.after,
    })),
  };
}
