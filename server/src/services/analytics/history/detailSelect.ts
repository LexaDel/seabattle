import type { Prisma } from '../../../generated/prisma/client.js';

export const detailMatchSelect = {
  id: true,
  mode: true,
  aiDifficulty: true,
  aiSide: true,
  status: true,
  startedAt: true,
  finishedAt: true,
  durationSec: true,
  participants: {
    select: {
      userId: true,
      side: true,
      result: true,
      shots: true,
      hits: true,
      misses: true,
      ratingBefore: true,
      ratingAfter: true,
      ratingDelta: true,
      hasShots: true,
      hasShipStats: true,
      hasBoards: true,
      hasRating: true,
      user: {
        select: { displayName: true },
      },
      shipStats: {
        select: { shipSize: true, count: true },
      },
      snapshot: {
        select: { schemaVersion: true, board: true },
      },
    },
  },
} as const satisfies Prisma.MatchSelect;

export type DetailMatchRecord = Prisma.MatchGetPayload<{
  select: typeof detailMatchSelect;
}>;
