import type { Prisma } from '../../../generated/prisma/client.js';

export const historyParticipantSelect = {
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
  match: {
    select: {
      id: true,
      mode: true,
      aiDifficulty: true,
      status: true,
      startedAt: true,
      finishedAt: true,
      durationSec: true,
      participants: {
        select: {
          userId: true,
          side: true,
          user: {
            select: { displayName: true },
          },
        },
      },
    },
  },
} as const satisfies Prisma.MatchParticipantSelect;

export type HistoryParticipantRecord = Prisma.MatchParticipantGetPayload<{
  select: typeof historyParticipantSelect;
}>;
