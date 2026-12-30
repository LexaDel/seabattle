import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../../generated/prisma/client.js';

import { prisma } from '../../../prisma.js';
import { computeStreaks } from './computeStreaks.js';
import { getExtendedStats } from './getExtendedStats.js';

vi.mock('../../../prisma.js', () => ({
  prisma: {
    matchParticipant: { findMany: vi.fn(), aggregate: vi.fn() },
    matchShipStat: { groupBy: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}));

describe('computeStreaks', () => {
  it.each([
    [[], null, null],
    [['win'], { result: 'win', length: 1 }, { result: 'win', length: 1 }],
    [['win', 'win', 'win'], { result: 'win', length: 3 }, { result: 'win', length: 3 }],
    [['loss', 'loss'], { result: 'loss', length: 2 }, { result: 'loss', length: 2 }],
    [['win', 'win', 'win', 'loss'], { result: 'loss', length: 1 }, { result: 'win', length: 3 }],
    [['loss', 'loss', 'win', 'win'], { result: 'win', length: 2 }, { result: 'loss', length: 2 }],
    [['win', 'loss', 'win'], { result: 'win', length: 1 }, { result: 'win', length: 1 }],
  ] as const)('computes streaks for %j', (input, expectedCurrent, expectedBest) => {
    expect(computeStreaks([...input])).toEqual({ currentStreak: expectedCurrent, bestStreak: expectedBest });
  });
});

function makeCountingStatsClient(size: number) {
  const findMany = vi.fn(async () =>
    Array.from({ length: size }, () => ({
      result: 'WIN',
      finishedAt: new Date('2026-11-01T00:00:00.000Z'),
    })),
  );
  const aggregate = vi.fn(async () => ({ _sum: { shots: 10, hits: 5 } }));
  const groupBy = vi.fn(async () => [{ shipSize: 1, _sum: { count: 1 } }]);
  const findUser = vi.fn(async () => ({ wins: size, losses: 0 }));
  const client = {
    matchParticipant: { findMany, aggregate },
    matchShipStat: { groupBy },
    user: { findUnique: findUser },
  } as unknown as PrismaClient;

  return { client, mocks: [findMany, aggregate, groupBy, findUser] };
}

describe('getExtendedStats', () => {
  beforeEach(() => {
    vi.mocked(prisma.matchParticipant.findMany).mockReset().mockResolvedValue([]);
    vi.mocked(prisma.matchParticipant.aggregate)
      .mockReset()
      .mockResolvedValue({
        _sum: { shots: null, hits: null },
      } as never);
    vi.mocked(prisma.matchShipStat.groupBy)
      .mockReset()
      .mockResolvedValue([] as never);
    vi.mocked(prisma.user.findUnique)
      .mockReset()
      .mockResolvedValue({ wins: 0, losses: 0 } as never);
  });

  it('returns nulls/zeros/empty series on empty history', async () => {
    const result = await getExtendedStats('u1');

    expect(result).toEqual({
      matches: 0,
      wins: 0,
      losses: 0,
      winRate: null,
      avgAccuracy: null,
      currentStreak: null,
      bestStreak: null,
      matchesByDay: [],
      shipsSunk: null,
      previousPeriod: null,
    });
    expect(prisma.matchParticipant.aggregate).toHaveBeenCalledWith({
      where: { userId: 'u1', hasShots: true, match: { mode: 'ONLINE' } },
      _sum: { shots: true, hits: true },
    });
    expect(prisma.matchParticipant.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: { userId: 'u1', match: { mode: 'ONLINE' } },
    });
  });

  it('uses User counters on zero Match history per contract', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ wins: 2, losses: 1 } as never);

    const result = await getExtendedStats('u1');

    expect(result.matches).toBe(0);
    expect(result.wins).toBe(2);
    expect(result.losses).toBe(1);
    expect(result.winRate).toBeNull();
  });

  it('computes rich aggregates, UTC day buckets, weighted accuracy and streaks', async () => {
    vi.mocked(prisma.matchParticipant.findMany).mockResolvedValueOnce([
      { result: 'WIN', finishedAt: new Date('2026-11-01T10:00:00.000Z') },
      { result: 'LOSS', finishedAt: new Date('2026-11-01T11:00:00.000Z') },
      { result: 'LOSS', finishedAt: new Date('2026-11-01T12:00:00.000Z') },
      { result: 'LOSS', finishedAt: new Date('2026-11-01T23:59:00.000Z') },
      { result: 'WIN', finishedAt: new Date('2026-11-02T00:00:00.000Z') },
    ] as never);
    vi.mocked(prisma.matchParticipant.aggregate).mockResolvedValueOnce({
      _sum: { shots: 150, hits: 60 },
    } as never);
    vi.mocked(prisma.matchShipStat.groupBy).mockResolvedValueOnce([
      { shipSize: 1, _sum: { count: 4 } },
      { shipSize: 3, _sum: { count: null } },
      { shipSize: 4, _sum: { count: 2 } },
      { shipSize: 9, _sum: { count: 99 } },
    ] as never);

    const result = await getExtendedStats('u1', prisma);

    expect(prisma.matchParticipant.findMany.mock.calls[0]?.[0]).toMatchObject({
      orderBy: [{ finishedAt: 'asc' }, { matchId: 'asc' }],
      select: { result: true, finishedAt: true },
    });
    expect(result.matches).toBe(5);
    expect(result.wins).toBe(2);
    expect(result.losses).toBe(3);
    expect(result.winRate).toBe(0.4);
    expect(result.avgAccuracy).toBe(0.4);
    expect(result.currentStreak).toEqual({ result: 'win', length: 1 });
    expect(result.bestStreak).toEqual({ result: 'loss', length: 3 });
    expect(result.matchesByDay).toEqual([
      { date: '2026-11-01', count: 4 },
      { date: '2026-11-02', count: 1 },
    ]);
    expect(result.shipsSunk).toEqual({ '1': 4, '2': 0, '3': 0, '4': 2 });
    expect(result.previousPeriod).toBeNull();
    expect(prisma.matchShipStat.groupBy.mock.calls[0]?.[0]).toMatchObject({
      where: { participant: { is: { userId: 'u1', hasShipStats: true, match: { mode: 'ONLINE' } } } },
    });
  });

  it('returns null avgAccuracy for zero summed shots or legacy-only history and zero shipsSunk when data exists', async () => {
    vi.mocked(prisma.matchParticipant.findMany).mockResolvedValueOnce([
      { result: 'LOSS', finishedAt: new Date('2026-11-01T10:00:00.000Z') },
    ] as never);
    vi.mocked(prisma.matchParticipant.aggregate).mockResolvedValueOnce({
      _sum: { shots: 0, hits: 0 },
    } as never);
    vi.mocked(prisma.matchShipStat.groupBy).mockResolvedValueOnce([{ shipSize: 1, _sum: { count: 0 } }] as never);

    const result = await getExtendedStats('u1');

    expect(result.avgAccuracy).toBeNull();
    expect(result.shipsSunk).toEqual({ '1': 0, '2': 0, '3': 0, '4': 0 });
    expect(result.winRate).toBe(0);
  });

  it('throws 404 NOT_FOUND if user is missing', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null as never);

    await expect(getExtendedStats('missing')).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('runs exactly four queries regardless of history size (no N+1)', async () => {
    const small = makeCountingStatsClient(0);
    await getExtendedStats('u1', small.client);
    const big = makeCountingStatsClient(500);
    await getExtendedStats('u1', big.client);

    expect(small.mocks.map((m) => m.mock.calls.length)).toEqual([1, 1, 1, 1]);
    expect(big.mocks.map((m) => m.mock.calls.length)).toEqual([1, 1, 1, 1]);
  });
});
