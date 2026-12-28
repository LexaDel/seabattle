import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';

import { prisma } from '../../prisma.js';
import { getRatingLeaderboard } from './getRatingLeaderboard.js';

vi.mock('../../prisma.js', () => ({
  prisma: {
    ratingState: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}));

function createCountingLeaderboardClient(size: number) {
  const findMany = vi.fn(async () =>
    Array.from({ length: size }, (_, i) => ({
      userId: `u-${i}`,
      rating: 1000,
      user: { displayName: `U${i}`, wins: 1, losses: 1 },
    })),
  );
  const count = vi.fn(async () => size);
  const findUnique = vi.fn(async () => null);
  const userFind = vi.fn(async () => ({ wins: 0, losses: 0 }));
  const client = {
    ratingState: { findMany, count, findUnique },
    user: { findUnique: userFind },
  } as unknown as PrismaClient;

  return { client, mocks: [findMany, count, findUnique, userFind] };
}

describe('getRatingLeaderboard', () => {
  beforeEach(() => {
    vi.mocked(prisma.ratingState.findMany)
      .mockReset()
      .mockResolvedValue([
        {
          userId: 'u-a',
          rating: 1200,
          user: { displayName: 'A', wins: 10, losses: 2 },
        },
        {
          userId: 'u-b',
          rating: 1100,
          user: { displayName: 'B', wins: 5, losses: 5 },
        },
      ] as never);
    vi.mocked(prisma.ratingState.count).mockReset();
    vi.mocked(prisma.ratingState.findUnique).mockReset();
    vi.mocked(prisma.user.findUnique).mockReset();
  });

  it('returns ranked me with deterministic tie-break rank and global page ranks', async () => {
    vi.mocked(prisma.ratingState.count).mockResolvedValueOnce(9).mockResolvedValueOnce(5);
    vi.mocked(prisma.ratingState.findUnique).mockResolvedValueOnce({
      rating: 1100,
      user: { wins: 5, losses: 5 },
    } as never);

    const result = await getRatingLeaderboard('me', 3, 2);

    expect(result.items).toEqual([
      { rank: 5, userId: 'u-a', displayName: 'A', rating: 1200, wins: 10, losses: 2, matchesPlayed: 12 },
      { rank: 6, userId: 'u-b', displayName: 'B', rating: 1100, wins: 5, losses: 5, matchesPlayed: 10 },
    ]);
    expect(result.pagination).toEqual({ page: 3, limit: 2, total: 9, totalPages: 5 });
    expect(result.me).toEqual({
      ranked: true,
      rank: 6,
      rating: 1100,
      wins: 5,
      losses: 5,
      matchesPlayed: 10,
    });
    expect(prisma.ratingState.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ rating: 'desc' }, { userId: 'asc' }],
        skip: 4,
        take: 2,
      }),
    );
    expect(prisma.ratingState.count).toHaveBeenNthCalledWith(2, {
      where: {
        OR: [{ rating: { gt: 1100 } }, { rating: 1100, userId: { lt: 'me' } }],
      },
    });
  });

  it('returns unranked me without fabricated rating and user counters', async () => {
    vi.mocked(prisma.ratingState.count).mockResolvedValueOnce(2);
    vi.mocked(prisma.ratingState.findUnique).mockResolvedValueOnce(null as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ wins: 4, losses: 2 } as never);

    const result = await getRatingLeaderboard('me', 1, 20, prisma);

    expect(result.me).toEqual({
      ranked: false,
      rank: null,
      rating: null,
      wins: 4,
      losses: 2,
      matchesPlayed: 6,
    });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'me' },
      select: { wins: true, losses: true },
    });
    expect(prisma.ratingState.count).toHaveBeenCalledTimes(1);
  });

  it('falls back to zero counters when user row is absent and handles empty table', async () => {
    vi.mocked(prisma.ratingState.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.ratingState.count).mockResolvedValueOnce(0);
    vi.mocked(prisma.ratingState.findUnique).mockResolvedValueOnce(null as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null as never);

    const result = await getRatingLeaderboard('ghost', 1, 20);

    expect(result.items).toEqual([]);
    expect(result.pagination).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0 });
    expect(result.me).toEqual({
      ranked: false,
      rank: null,
      rating: null,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
    });
  });

  it('executes a constant number of queries for small and large pages (no N+1)', async () => {
    const small = createCountingLeaderboardClient(1);
    await getRatingLeaderboard('me', 1, 1, small.client);
    const smallCalls = small.mocks.reduce((sum, m) => sum + m.mock.calls.length, 0);

    const large = createCountingLeaderboardClient(100);
    await getRatingLeaderboard('me', 1, 100, large.client);
    const largeCalls = large.mocks.reduce((sum, m) => sum + m.mock.calls.length, 0);

    expect(smallCalls).toBe(4);
    expect(largeCalls).toBe(4);
  });
});
