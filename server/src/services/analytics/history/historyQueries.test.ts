import { ERROR_CODES } from '@seabattle/game-protocol';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../../generated/prisma/client.js';

import { prisma } from '../../../prisma.js';
import { getMatchDetail } from './getMatchDetail.js';
import { getMatchHistory } from './getMatchHistory.js';
import { toMatchSummary } from './toMatchSummary.js';

vi.mock('../../../prisma.js', () => ({
  prisma: {
    matchParticipant: { findMany: vi.fn(), count: vi.fn() },
    match: { findFirst: vi.fn() },
  },
}));

const finishedAt = new Date('2026-12-01T10:05:00.000Z');
const startedAt = new Date('2026-12-01T10:00:00.000Z');

function makeBoard(missAt: { x: number; y: number }) {
  const cells = [];
  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      const isMiss = x === missAt.x && y === missAt.y;
      cells.push({ x, y, state: isMiss ? 'miss' : 'empty', shipId: null });
    }
  }
  return { version: 1, fieldSize: 10, cells, ships: [] };
}

function historyRow(overrides: Record<string, unknown> = {}) {
  return {
    userId: 'me',
    side: 'PLAYER1',
    result: 'WIN',
    shots: 10,
    hits: 5,
    misses: 5,
    ratingBefore: 1000,
    ratingAfter: 1016,
    ratingDelta: 16,
    hasShots: true,
    hasShipStats: true,
    hasBoards: true,
    hasRating: true,
    user: { displayName: 'Me' },
    match: {
      id: 'm1',
      mode: 'ONLINE',
      aiDifficulty: null,
      status: 'FINISHED',
      startedAt,
      finishedAt,
      durationSec: 300,
      participants: [
        { userId: 'me', side: 'PLAYER1', user: { displayName: 'Me' } },
        { userId: 'opp', side: 'PLAYER2', user: { displayName: 'Opponent' } },
      ],
    },
    ...overrides,
  };
}

function detailMatch() {
  return {
    id: 'm1',
    mode: 'ONLINE',
    aiDifficulty: null,
    aiSide: null,
    status: 'FINISHED',
    startedAt,
    finishedAt,
    durationSec: 300,
    participants: [
      {
        userId: 'me',
        side: 'PLAYER1',
        result: 'WIN',
        shots: 10,
        hits: 5,
        misses: 5,
        ratingBefore: 1000,
        ratingAfter: 1016,
        ratingDelta: 16,
        hasShots: true,
        hasShipStats: true,
        hasBoards: true,
        hasRating: true,
        user: { displayName: 'Me' },
        shipStats: [
          { shipSize: 1, count: 1 },
          { shipSize: 2, count: 0 },
          { shipSize: 3, count: 2 },
          { shipSize: 4, count: 0 },
        ],
        snapshot: { schemaVersion: 1, board: makeBoard({ x: 8, y: 8 }) },
      },
      {
        userId: 'opp',
        side: 'PLAYER2',
        result: 'LOSS',
        shots: 8,
        hits: 2,
        misses: 6,
        ratingBefore: 1000,
        ratingAfter: 984,
        ratingDelta: -16,
        hasShots: true,
        hasShipStats: true,
        hasBoards: true,
        hasRating: true,
        user: { displayName: 'Opponent' },
        shipStats: [
          { shipSize: 1, count: 0 },
          { shipSize: 2, count: 1 },
          { shipSize: 3, count: 0 },
          { shipSize: 4, count: 0 },
        ],
        snapshot: { schemaVersion: 1, board: makeBoard({ x: 1, y: 1 }) },
      },
    ],
  };
}

describe('getMatchHistory', () => {
  beforeEach(() => {
    vi.mocked(prisma.matchParticipant.findMany).mockReset().mockResolvedValue([]);
    vi.mocked(prisma.matchParticipant.count).mockReset().mockResolvedValue(0);
  });

  it('uses default prisma client, returns empty pagination with totalPages 0, and only two delegate calls', async () => {
    const result = await getMatchHistory('me', { page: 1, limit: 20 });

    expect(result).toEqual({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    expect(prisma.matchParticipant.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.matchParticipant.count).toHaveBeenCalledTimes(1);
    expect(prisma.matchParticipant.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: { userId: 'me' },
      orderBy: [{ finishedAt: 'desc' }, { matchId: 'desc' }],
      skip: 0,
      take: 20,
    });
  });

  it('builds combined filters, skip/take and opponent case-insensitive filter in one where', async () => {
    vi.mocked(prisma.matchParticipant.count).mockResolvedValueOnce(25);

    await getMatchHistory('me', {
      page: 3,
      limit: 10,
      result: 'loss',
      opponent: 'Alice',
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-12-01T00:00:00.000Z',
    });

    const where = prisma.matchParticipant.findMany.mock.calls[0]?.[0]?.where;
    expect(where).toMatchObject({ userId: 'me', result: 'LOSS' });
    expect(where?.finishedAt?.gte).toEqual(new Date('2026-11-01T00:00:00.000Z'));
    expect(where?.finishedAt?.lt).toEqual(new Date('2026-12-01T00:00:00.000Z'));
    expect(where?.match).toEqual({
      participants: {
        some: {
          userId: { not: 'me' },
          user: { displayName: { equals: 'Alice', mode: 'insensitive' } },
        },
      },
    });
    expect(prisma.matchParticipant.count).toHaveBeenCalledWith({ where });
    expect(prisma.matchParticipant.findMany.mock.calls[0]?.[0]).toMatchObject({ skip: 20, take: 10 });
  });

  it('escapes ILIKE wildcards and backslashes in opponent exact match', async () => {
    for (const [input, escaped] of [
      ['100%', '100\\%'],
      ['a_b', 'a\\_b'],
      ['100%_\\Bob', '100\\%\\_\\\\Bob'],
      ['Bob\\', 'Bob\\\\'],
    ] as const) {
      await getMatchHistory('me', { page: 1, limit: 20, opponent: input });
      const where = prisma.matchParticipant.findMany.mock.calls.at(-1)?.[0]?.where;
      expect(where?.match).toEqual({
        participants: {
          some: {
            userId: { not: 'me' },
            user: { displayName: { equals: escaped, mode: 'insensitive' } },
          },
        },
      });
    }
  });

  it('handles from-only, to-only and win result filters and partial results', async () => {
    await getMatchHistory('me', { page: 2, limit: 7, from: '2026-11-01T00:00:00.000Z', result: 'win' });
    const fromWhere = prisma.matchParticipant.findMany.mock.calls.at(-1)?.[0]?.where as Record<
      string,
      Record<string, unknown>
    >;
    expect(fromWhere.result).toBe('WIN');
    expect(fromWhere.finishedAt).toEqual({ gte: new Date('2026-11-01T00:00:00.000Z') });

    await getMatchHistory('me', { page: 1, limit: 7, to: '2026-12-01T00:00:00.000Z' });
    const toWhere = prisma.matchParticipant.findMany.mock.calls.at(-1)?.[0]?.where as Record<
      string,
      Record<string, unknown>
    >;
    expect(toWhere.finishedAt).toEqual({ lt: new Date('2026-12-01T00:00:00.000Z') });

    vi.mocked(prisma.matchParticipant.count).mockResolvedValueOnce(20);
    vi.mocked(prisma.matchParticipant.findMany).mockResolvedValueOnce([historyRow()] as never);
    const result = await getMatchHistory('me', { page: 1, limit: 10 });
    expect(result.pagination).toEqual({ page: 1, limit: 10, total: 20, totalPages: 2 });
    expect(result.items[0]).toEqual({
      id: 'm1',
      mode: 'ONLINE',
      aiDifficulty: null,
      status: 'FINISHED',
      result: 'win',
      opponent: { userId: 'opp', displayName: 'Opponent' },
      finishedAt: '2026-12-01T10:05:00.000Z',
      startedAt: '2026-12-01T10:00:00.000Z',
      durationSec: 300,
      shots: 10,
      hits: 5,
      misses: 5,
      accuracy: 0.5,
      rating: { before: 1000, after: 1016, delta: 16 },
      dataAvailability: { shots: true, shipStats: true, boards: true, rating: true },
    });
  });

  it('maps legacy rows with null data fields and selects the opponent for player 2', async () => {
    const legacy = historyRow({
      userId: 'opp',
      result: 'LOSS',
      shots: null,
      hits: null,
      misses: null,
      ratingBefore: null,
      ratingAfter: null,
      ratingDelta: null,
      hasShots: false,
      hasShipStats: false,
      hasBoards: false,
      hasRating: false,
    });
    legacy.match.startedAt = null;
    legacy.match.durationSec = null;
    legacy.match.id = 'legacy-1';
    vi.mocked(prisma.matchParticipant.findMany).mockResolvedValueOnce([legacy] as never);
    vi.mocked(prisma.matchParticipant.count).mockResolvedValueOnce(1);

    const result = await getMatchHistory('opp', { page: 1, limit: 20 });

    expect(result.items[0]).toMatchObject({
      id: 'legacy-1',
      result: 'loss',
      opponent: { userId: 'me', displayName: 'Me' },
      startedAt: null,
      durationSec: null,
      shots: null,
      hits: null,
      misses: null,
      accuracy: null,
      rating: null,
      dataAvailability: { shots: false, shipStats: false, boards: false, rating: false },
    });
  });

  it('throws INTERNAL_ERROR when opponent data is missing', async () => {
    const broken = historyRow();
    broken.match.participants = [broken.match.participants[0]!];
    vi.mocked(prisma.matchParticipant.findMany).mockResolvedValueOnce([broken] as never);

    await expect(getMatchHistory('me', { page: 1, limit: 20 })).rejects.toMatchObject({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
    });
  });

  it('keeps a fixed query count regardless of page size (no N+1)', async () => {
    const calls: string[] = [];
    const customClient = {
      matchParticipant: {
        findMany: vi.fn(async () => {
          calls.push('findMany');
          return [];
        }),
        count: vi.fn(async () => {
          calls.push('count');
          return 0;
        }),
      },
    } as unknown as PrismaClient;

    await getMatchHistory('me', { page: 1, limit: 1 }, customClient);
    const firstCount = calls.length;
    calls.length = 0;

    await getMatchHistory('me', { page: 1, limit: 50 }, customClient);

    expect(firstCount).toBe(2);
    expect(calls.length).toBe(firstCount);
  });
});

describe('getMatchDetail', () => {
  beforeEach(() => {
    vi.mocked(prisma.match.findFirst).mockReset();
  });

  it('returns 404 NOT_FOUND both when missing and when requester is not in participants', async () => {
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(null as never);
    await expect(getMatchDetail('stranger', 'm1')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Match not found',
    });

    const withoutMe = detailMatch();
    withoutMe.participants = withoutMe.participants.filter((p) => p.userId !== 'me');
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(withoutMe as never);
    await expect(getMatchDetail('stranger', 'm1')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Match not found',
    });

    expect(prisma.match.findFirst.mock.calls[0]?.[0]).toMatchObject({
      where: { id: 'm1', participants: { some: { userId: 'stranger' } } },
    });
  });

  it('returns 500 when opponent data is missing', async () => {
    const partial = detailMatch();
    partial.participants = [partial.participants[0]!];
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(partial as never);

    await expect(getMatchDetail('me', 'm1')).rejects.toMatchObject({ statusCode: 500 });
  });

  it('builds detail for player 1 with own full board and projected opponent board and per-user ship stats', async () => {
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(detailMatch() as never);

    const detail = await getMatchDetail('me', 'm1');

    expect(detail).toMatchObject({
      id: 'm1',
      result: 'win',
      shots: 10,
      hits: 5,
      accuracy: 0.5,
      dataAvailability: { shots: true, shipStats: true, boards: true, rating: true },
    });
    expect(detail.you.userId).toBe('me');
    expect(detail.you.shipStats).toEqual({ '1': 1, '2': 0, '3': 2, '4': 0 });
    expect(detail.opponent.userId).toBe('opp');
    expect(detail.opponent.displayName).toBe('Opponent');
    expect(detail.opponent.shipStats).toEqual({ '1': 0, '2': 1, '3': 0, '4': 0 });
    expect(detail.opponent.rating).toEqual({ before: 1000, after: 984, delta: -16 });

    expect(detail.boards.own?.cells).toHaveLength(100);
    expect(detail.boards.opponent?.cells).toHaveLength(1);
    expect(detail.boards.opponent?.cells[0]).toMatchObject({ x: 1, y: 1, state: 'miss' });
  });

  it('swaps own/opponent board perspective correctly for player 2', async () => {
    const p2Detail = detailMatch();
    p2Detail.participants[0]!.result = 'LOSS';
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(p2Detail as never);

    const detail = await getMatchDetail('opp', 'm1');

    expect(detail.result).toBe('loss');
    expect(detail.you.userId).toBe('opp');
    expect(detail.opponent.userId).toBe('me');
    expect(detail.boards.own?.cells).toHaveLength(100);
    expect(detail.boards.own?.cells.some((c) => c.x === 1 && c.y === 1)).toBe(true);
    expect(detail.boards.opponent?.cells).toHaveLength(1);
    expect(detail.boards.opponent?.cells[0]).toMatchObject({ x: 8, y: 8, state: 'miss' });
  });

  it('handles legacy missing boards, missing snapshots with hasBoards true, and unowned flags', async () => {
    const legacy = detailMatch();
    for (const p of legacy.participants) {
      p.hasBoards = false;
      p.hasShipStats = false;
      p.hasShots = false;
      p.hasRating = false;
    }
    legacy.participants[0]!.snapshot = null;
    legacy.participants[1]!.snapshot = null;
    legacy.startedAt = null as never;
    legacy.durationSec = null as never;
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(legacy as never);

    const detail = await getMatchDetail('me', 'm1');

    expect(detail.startedAt).toBeNull();
    expect(detail.durationSec).toBeNull();
    expect(detail.boards).toEqual({ own: null, opponent: null });
    expect(detail.you.shipStats).toBeNull();
    expect(detail.opponent.shipStats).toBeNull();
    expect(detail.dataAvailability.boards).toBe(false);

    const missingOwnSnapshot = detailMatch();
    missingOwnSnapshot.participants[0]!.snapshot = null;
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(missingOwnSnapshot as never);
    const ownMissing = await getMatchDetail('me', 'm1');
    expect(ownMissing.boards.own).toBeNull();
    expect(ownMissing.boards.opponent).not.toBeNull();
  });
});

function makeAiSideFixture() {
  const cells = [];
  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      const isSunkCell = y === 0 && x < 2;
      const isHitCell = y === 5 && (x === 5 || x === 6);
      const isMissCell = y === 9 && (x === 8 || x === 9);
      cells.push({
        x,
        y,
        state: isSunkCell ? 'sunk' : isHitCell ? 'hit' : isMissCell ? 'miss' : 'empty',
        shipId: isSunkCell ? 1 : isHitCell ? 2 : null,
      });
    }
  }

  return {
    shots: 6,
    hits: 4,
    misses: 2,
    shipStats: [
      { shipSize: 1, count: 1 },
      { shipSize: 2, count: 0 },
      { shipSize: 3, count: 0 },
      { shipSize: 4, count: 0 },
    ],
    board: {
      version: 1,
      fieldSize: 10,
      cells,
      ships: [
        {
          id: 1,
          size: 2,
          sunk: true,
          cells: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
          ],
        },
        {
          id: 2,
          size: 3,
          sunk: false,
          cells: [
            { x: 5, y: 5 },
            { x: 6, y: 5 },
            { x: 7, y: 5 },
          ],
        },
      ],
    },
  };
}

describe('AI training match history and detail', () => {
  beforeEach(() => {
    vi.mocked(prisma.matchParticipant.findMany).mockReset().mockResolvedValue([]);
    vi.mocked(prisma.matchParticipant.count).mockReset().mockResolvedValue(0);
    vi.mocked(prisma.match.findFirst).mockReset();
  });

  it('supports mode filter together with result and opponent filters', async () => {
    await getMatchHistory('me', { page: 2, limit: 5, mode: 'AI', result: 'win', opponent: 'Bob' });

    const where = prisma.matchParticipant.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.match?.mode).toBe('AI');
    expect(where?.match?.participants?.some?.userId).toEqual({ not: 'me' });
    expect(prisma.matchParticipant.count).toHaveBeenCalledWith({ where });
  });

  it('maps AI summary with null opponent userId and difficulty without requiring a second participant', () => {
    const row = historyRow();
    row.match.mode = 'AI';
    row.match.aiDifficulty = 'hard';
    row.match.participants = [row.match.participants[0]!];

    const summary = toMatchSummary('me', row as never);
    expect(summary).toMatchObject({
      mode: 'AI',
      aiDifficulty: 'hard',
      result: 'win',
      opponent: { userId: null, displayName: 'computer' },
    });
  });

  it('maps AI detail opponent stats, inverse result and projected AI board without touching online opponent rows', async () => {
    const detail = detailMatch();
    detail.mode = 'AI';
    detail.aiDifficulty = 'medium';
    detail.aiSide = makeAiSideFixture() as never;
    detail.participants = [detail.participants[0]!];
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(detail as never);

    const result = await getMatchDetail('me', 'm1');

    expect(result.mode).toBe('AI');
    expect(result.aiDifficulty).toBe('medium');
    expect(result.you.userId).toBe('me');
    expect(result.opponent).toMatchObject({
      userId: null,
      result: 'loss',
      shots: 6,
      hits: 4,
      misses: 2,
      accuracy: 4 / 6,
      rating: null,
      shipStats: { '1': 1, '2': 0, '3': 0, '4': 0 },
      dataAvailability: { shots: true, shipStats: true, boards: true, rating: false },
    });
    expect(result.boards.own?.cells).toHaveLength(100);
    expect(result.boards.opponent?.ships).toHaveLength(1);
    expect(result.boards.opponent?.ships[0]?.sunk).toBe(true);
    expect(result.boards.opponent?.cells.every((cell) => cell.state !== 'empty')).toBe(true);
    expect(result.boards.opponent?.cells.some((cell) => cell.x === 5 && cell.y === 5 && cell.state === 'hit')).toBe(
      true,
    );
    expect(result.boards.opponent?.cells.some((cell) => cell.x === 7 && cell.y === 5)).toBe(false);
  });

  it('rejects AI detail when aiSide snapshot data is malformed instead of faking zeros', async () => {
    const detail = detailMatch();
    detail.mode = 'AI';
    detail.aiDifficulty = 'easy';
    detail.aiSide = { shots: 10 } as never;
    detail.participants = [detail.participants[0]!];
    vi.mocked(prisma.match.findFirst).mockResolvedValueOnce(detail as never);

    await expect(getMatchDetail('me', 'm1')).rejects.toMatchObject({ statusCode: 500 });
  });
});
