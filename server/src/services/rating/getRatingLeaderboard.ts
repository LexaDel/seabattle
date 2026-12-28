import type { PrismaClient } from '../../generated/prisma/client.js';
import type { RatingListResult, RatingMe } from './leaderboardModel.js';

import { prisma as defaultPrisma } from '../../prisma.js';

export async function getRatingLeaderboard(
  userId: string,
  page: number,
  limit: number,
  client: PrismaClient = defaultPrisma,
): Promise<RatingListResult> {
  const skip = (page - 1) * limit;

  const [rows, total, meState] = await Promise.all([
    client.ratingState.findMany({
      orderBy: [{ rating: 'desc' }, { userId: 'asc' }],
      skip,
      take: limit,
      select: {
        userId: true,
        rating: true,
        user: {
          select: { displayName: true, wins: true, losses: true },
        },
      },
    }),
    client.ratingState.count(),
    client.ratingState.findUnique({
      where: { userId },
      select: {
        rating: true,
        user: { select: { wins: true, losses: true } },
      },
    }),
  ]);

  const me = await resolveMe(userId, meState, client);

  return {
    items: rows.map((row, index) => ({
      rank: skip + index + 1,
      userId: row.userId,
      displayName: row.user.displayName,
      rating: row.rating,
      wins: row.user.wins,
      losses: row.user.losses,
      matchesPlayed: row.user.wins + row.user.losses,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    me,
  };
}

async function resolveMe(
  userId: string,
  meState: { rating: number; user: { wins: number; losses: number } } | null,
  client: PrismaClient,
): Promise<RatingMe> {
  if (meState) {
    const aheadCount = await client.ratingState.count({
      where: {
        OR: [{ rating: { gt: meState.rating } }, { rating: meState.rating, userId: { lt: userId } }],
      },
    });

    return {
      ranked: true,
      rank: aheadCount + 1,
      rating: meState.rating,
      wins: meState.user.wins,
      losses: meState.user.losses,
      matchesPlayed: meState.user.wins + meState.user.losses,
    };
  }

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { wins: true, losses: true },
  });
  const wins = user?.wins ?? 0;
  const losses = user?.losses ?? 0;

  return {
    ranked: false,
    rank: null,
    rating: null,
    wins,
    losses,
    matchesPlayed: wins + losses,
  };
}
