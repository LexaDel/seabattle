import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../../generated/prisma/client.js';
import type { ExtendedStats, StreakView } from './model.js';

import { prisma as defaultPrisma } from '../../../prisma.js';
import { ApiError } from '../../../utils/ApiError.js';
import { computeStreaks } from './computeStreaks.js';

export async function getExtendedStats(userId: string, client: PrismaClient = defaultPrisma): Promise<ExtendedStats> {
  const [orderedRows, accuracySums, shipGroups, user] = await Promise.all([
    client.matchParticipant.findMany({
      where: { userId, match: { mode: 'ONLINE' } },
      orderBy: [{ finishedAt: 'asc' }, { matchId: 'asc' }],
      select: { result: true, finishedAt: true },
    }),
    client.matchParticipant.aggregate({
      where: { userId, hasShots: true, match: { mode: 'ONLINE' } },
      _sum: { shots: true, hits: true },
    }),
    client.matchShipStat.groupBy({
      by: ['shipSize'],
      where: {
        participant: {
          is: { userId, hasShipStats: true, match: { mode: 'ONLINE' } },
        },
      },
      _sum: { count: true },
    }),
    client.user.findUnique({
      where: { id: userId },
      select: { wins: true, losses: true },
    }),
  ]);

  if (!user) {
    throw new ApiError('User not found', 404, ERROR_CODES.NOT_FOUND);
  }

  let historyWins = 0;
  const results: Array<'win' | 'loss'> = [];
  const dayCounts = new Map<string, number>();

  for (const row of orderedRows) {
    const outcome: StreakView['result'] = row.result === 'WIN' ? 'win' : 'loss';
    results.push(outcome);

    if (outcome === 'win') {
      historyWins += 1;
    }

    const day = row.finishedAt.toISOString().slice(0, 10);
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  }

  const historyMatches = results.length;
  const matches = historyMatches;
  const wins = historyMatches > 0 ? historyWins : user.wins;
  const losses = historyMatches > 0 ? historyMatches - historyWins : user.losses;
  const winRate = historyMatches > 0 ? historyWins / historyMatches : null;

  const accuracyTotals = accuracySums['_sum'];
  const totalShots = accuracyTotals.shots ?? 0;
  const totalHits = accuracyTotals.hits ?? 0;
  const avgAccuracy = totalShots > 0 ? totalHits / totalShots : null;

  const days = [...dayCounts.keys()].toSorted();
  const matchesByDay = days.map((date) => ({ date, count: dayCounts.get(date)! }));

  let shipsSunk: ExtendedStats['shipsSunk'] = null;

  if (shipGroups.length > 0) {
    const sums: NonNullable<ExtendedStats['shipsSunk']> = { '1': 0, '2': 0, '3': 0, '4': 0 };

    for (const group of shipGroups) {
      if (group.shipSize >= 1 && group.shipSize <= 4) {
        sums[String(group.shipSize) as keyof typeof sums] += group['_sum'].count ?? 0;
      }
    }

    shipsSunk = sums;
  }

  const streaks = computeStreaks(results);

  return {
    matches,
    wins,
    losses,
    winRate,
    avgAccuracy,
    currentStreak: streaks.currentStreak,
    bestStreak: streaks.bestStreak,
    matchesByDay,
    shipsSunk,
    previousPeriod: null,
  };
}
