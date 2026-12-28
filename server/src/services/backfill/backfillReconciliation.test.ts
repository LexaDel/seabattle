import { describe, expect, it, vi } from 'vitest';

import type { LegacyGameRecord } from '../analytics/gameAudit/index.js';
import type {
  BackfillReconciliationInvariants,
  BackfillReconciliationSnapshot,
  ReconciliationAccumulator,
  ReconciliationGameRecord,
  ReconciliationMatchParticipantRecord,
  ReconciliationMatchRecord,
  ReconciliationUserRecord,
} from './index.js';

import {
  buildBackfillReconciliationReport,
  collectBackfillReconciliationSnapshot,
  createReconciliationAccumulator,
  runBackfillReconciliation,
} from './index.js';

const now = new Date('2026-12-28T12:00:00.000Z');
const liveFinishedAt = new Date('2026-12-28T10:10:00.000Z');
const legacyFinishedAt = new Date('2026-12-28T11:10:00.000Z');

function liveGameRecord(): LegacyGameRecord {
  return {
    id: 'g1',
    status: 'FINISHED',
    player1Id: 'u1',
    player2Id: 'u2',
    winnerId: 'u1',
    startedAt: new Date('2026-12-28T10:00:00.000Z'),
    finishedAt: liveFinishedAt,
  };
}

function legacyGameRecord(): LegacyGameRecord {
  return {
    id: 'g2',
    status: 'FORFEITED',
    player1Id: 'u1',
    player2Id: 'u2',
    winnerId: 'u2',
    startedAt: new Date('2026-12-28T11:00:00.000Z'),
    finishedAt: legacyFinishedAt,
  };
}

function liveParticipant(
  side: 'PLAYER1' | 'PLAYER2',
  userId: string,
  result: 'WIN' | 'LOSS',
): ReconciliationMatchParticipantRecord {
  const delta = result === 'WIN' ? 16 : -16;

  return {
    userId,
    side,
    result,
    shots: 3,
    hits: 1,
    misses: 2,
    ratingEligible: true,
    ratingBefore: 1000,
    ratingAfter: 1000 + delta,
    ratingDelta: delta,
    finishedAt: liveFinishedAt,
    hasShots: true,
    hasShipStats: true,
    hasBoards: true,
    hasRating: true,
    shipStatSizes: [1, 2, 3, 4],
    snapshot: {
      fieldOwnerSide: side,
      schemaVersion: 1,
    },
  };
}

function legacyParticipant(
  side: 'PLAYER1' | 'PLAYER2',
  userId: string,
  result: 'WIN' | 'LOSS',
): ReconciliationMatchParticipantRecord {
  return {
    userId,
    side,
    result,
    shots: null,
    hits: null,
    misses: null,
    ratingEligible: false,
    ratingBefore: null,
    ratingAfter: null,
    ratingDelta: null,
    finishedAt: legacyFinishedAt,
    hasShots: false,
    hasShipStats: false,
    hasBoards: false,
    hasRating: false,
    shipStatSizes: [],
    snapshot: null,
  };
}

function makeLiveMatch(): ReconciliationMatchRecord {
  return {
    id: 'm1',
    gameId: 'g1',
    mode: 'ONLINE',
    status: 'FINISHED',
    startedAt: new Date('2026-12-28T10:00:00.000Z'),
    finishedAt: liveFinishedAt,
    durationSec: 600,
    dataVersion: 1,
    source: 'LIVE',
    game: liveGameRecord(),
    participants: [liveParticipant('PLAYER1', 'u1', 'WIN'), liveParticipant('PLAYER2', 'u2', 'LOSS')],
    ratingChanges: [
      { userId: 'u1', before: 1000, delta: 16, after: 1016 },
      { userId: 'u2', before: 1000, delta: -16, after: 984 },
    ],
  };
}

function makeBackfillMatch(): ReconciliationMatchRecord {
  return {
    id: 'm2',
    gameId: 'g2',
    mode: 'ONLINE',
    status: 'FORFEITED',
    startedAt: new Date('2026-12-28T11:00:00.000Z'),
    finishedAt: legacyFinishedAt,
    durationSec: 600,
    dataVersion: 1,
    source: 'BACKFILL',
    game: legacyGameRecord(),
    participants: [legacyParticipant('PLAYER1', 'u1', 'LOSS'), legacyParticipant('PLAYER2', 'u2', 'WIN')],
    ratingChanges: [],
  };
}

function cloneMatch(match: ReconciliationMatchRecord): ReconciliationMatchRecord {
  return {
    ...match,
    startedAt: match.startedAt ? new Date(match.startedAt) : null,
    finishedAt: new Date(match.finishedAt),
    game: match.game
      ? {
          ...match.game,
          startedAt: match.game.startedAt ? new Date(match.game.startedAt) : null,
          finishedAt: match.game.finishedAt ? new Date(match.game.finishedAt) : null,
        }
      : null,
    participants: match.participants.map((participant) => ({
      ...participant,
      finishedAt: new Date(participant.finishedAt),
      shipStatSizes: [...participant.shipStatSizes],
      snapshot: participant.snapshot ? { ...participant.snapshot } : null,
    })),
    ratingChanges: match.ratingChanges.map((change) => ({ ...change })),
  };
}

function baseUsers(): ReconciliationUserRecord[] {
  return [
    { id: 'u1', wins: 1, losses: 1 },
    { id: 'u2', wins: 1, losses: 1 },
  ];
}

function gameWithMatch(record: LegacyGameRecord, hasMatch = true): ReconciliationGameRecord {
  return { ...record, hasMatch };
}

interface SourceData {
  games: ReconciliationGameRecord[];
  matches: ReconciliationMatchRecord[];
  users: ReconciliationUserRecord[];
}

function sliceAfter<T extends { id: string }>(items: T[], cursor: string | null, limit: number): T[] {
  return items
    .filter((item) => cursor === null || item.id > cursor)
    .toSorted((left, right) => left.id.localeCompare(right.id))
    .slice(0, limit);
}

function sourceFromArrays(data: SourceData) {
  return {
    readGamesBatch: vi.fn(async (cursor: string | null, limit: number) => sliceAfter(data.games, cursor, limit)),
    readMatchesBatch: vi.fn(async (cursor: string | null, limit: number) => sliceAfter(data.matches, cursor, limit)),
    readUsersBatch: vi.fn(async (cursor: string | null, limit: number) => sliceAfter(data.users, cursor, limit)),
  };
}

function baseData(): SourceData {
  return {
    games: [gameWithMatch(liveGameRecord()), gameWithMatch(legacyGameRecord())],
    matches: [makeLiveMatch(), makeBackfillMatch()],
    users: baseUsers(),
  };
}

function accumulate(
  input: {
    games?: ReconciliationGameRecord[];
    matches?: ReconciliationMatchRecord[];
    users?: ReconciliationUserRecord[];
  },
  accumulator: ReconciliationAccumulator = createReconciliationAccumulator(now),
): BackfillReconciliationSnapshot {
  for (const game of input.games ?? []) {
    accumulator.addGame(game);
  }

  for (const match of input.matches ?? []) {
    accumulator.addMatch(match);
  }

  for (const user of input.users ?? []) {
    accumulator.addUser(user);
  }

  return accumulator.toSnapshot(now);
}

function baseSnapshot(): BackfillReconciliationSnapshot {
  return {
    generatedAt: now,
    games: {
      total: 2,
      eligible: 2,
      eligibleWithoutMatch: 0,
    },
    matches: {
      total: 2,
      live: 1,
      backfill: 1,
      duplicateGameIds: 0,
      backfillParticipantCountIssues: 0,
      backfillLegacyFieldIssues: 0,
      backfillExtraDataIssues: 0,
      backfillGameMismatchIssues: 0,
      liveDataIssues: 0,
      ratingSumIssues: 0,
      ratingCoverageIssues: 0,
    },
    users: {
      total: 2,
      totalWins: 2,
      totalLosses: 2,
      historyWins: 2,
      historyLosses: 2,
      usersWithWinsMismatch: 0,
      usersWithLossesMismatch: 0,
      usersWithAnyMismatch: 0,
    },
  };
}

describe('buildBackfillReconciliationReport', () => {
  it('returns an ok read-only report when all invariants hold', () => {
    const report = buildBackfillReconciliationReport(baseSnapshot());

    expect(report).toEqual({
      generatedAt: now.toISOString(),
      readOnly: true,
      ok: true,
      games: { total: 2, eligible: 2, eligibleWithoutMatch: 0 },
      matches: {
        total: 2,
        live: 1,
        backfill: 1,
        issues: {
          duplicateGameIds: 0,
          backfillParticipantCount: 0,
          backfillLegacyFields: 0,
          backfillExtraData: 0,
          backfillGameMismatch: 0,
          liveData: 0,
          ratingSum: 0,
          ratingCoverage: 0,
        },
      },
      usersCounters: {
        totalUsers: 2,
        usersTotalWins: 2,
        usersTotalLosses: 2,
        historyTotalWins: 2,
        historyTotalLosses: 2,
        winsDelta: 0,
        lossesDelta: 0,
        usersWithWinsMismatch: 0,
        usersWithLossesMismatch: 0,
        usersWithAnyMismatch: 0,
      },
      invariants: {
        duplicateGameIdsAbsent: true,
        eligibleGamesBackfilled: true,
        backfillParticipantsValid: true,
        backfillLegacyFieldsValid: true,
        backfillExtraDataAbsent: true,
        backfillMatchesMatchGames: true,
        liveMatchDataValid: true,
        ratingDeltasZeroSum: true,
        ratingCoverageComplete: true,
        usersCountersMatchHistory: true,
      },
    });
  });

  it.each<{
    name: string;
    mutate: (snapshot: BackfillReconciliationSnapshot) => void;
    failedInvariant: keyof BackfillReconciliationInvariants;
  }>([
    {
      name: 'duplicate game ids',
      mutate: (snapshot) => {
        snapshot.matches.duplicateGameIds = 1;
      },
      failedInvariant: 'duplicateGameIdsAbsent',
    },
    {
      name: 'eligible game without match',
      mutate: (snapshot) => {
        snapshot.games.eligibleWithoutMatch = 1;
      },
      failedInvariant: 'eligibleGamesBackfilled',
    },
    {
      name: 'backfill participant count',
      mutate: (snapshot) => {
        snapshot.matches.backfillParticipantCountIssues = 1;
      },
      failedInvariant: 'backfillParticipantsValid',
    },
    {
      name: 'backfill legacy fields',
      mutate: (snapshot) => {
        snapshot.matches.backfillLegacyFieldIssues = 1;
      },
      failedInvariant: 'backfillLegacyFieldsValid',
    },
    {
      name: 'backfill extra data',
      mutate: (snapshot) => {
        snapshot.matches.backfillExtraDataIssues = 1;
      },
      failedInvariant: 'backfillExtraDataAbsent',
    },
    {
      name: 'backfill game mismatch',
      mutate: (snapshot) => {
        snapshot.matches.backfillGameMismatchIssues = 1;
      },
      failedInvariant: 'backfillMatchesMatchGames',
    },
    {
      name: 'live data issues',
      mutate: (snapshot) => {
        snapshot.matches.liveDataIssues = 1;
      },
      failedInvariant: 'liveMatchDataValid',
    },
    {
      name: 'rating sum issues',
      mutate: (snapshot) => {
        snapshot.matches.ratingSumIssues = 1;
      },
      failedInvariant: 'ratingDeltasZeroSum',
    },
    {
      name: 'rating coverage issues',
      mutate: (snapshot) => {
        snapshot.matches.ratingCoverageIssues = 1;
      },
      failedInvariant: 'ratingCoverageComplete',
    },
    {
      name: 'users with wins mismatch',
      mutate: (snapshot) => {
        snapshot.users.usersWithWinsMismatch = 1;
      },
      failedInvariant: 'usersCountersMatchHistory',
    },
    {
      name: 'users with losses mismatch',
      mutate: (snapshot) => {
        snapshot.users.usersWithLossesMismatch = 1;
      },
      failedInvariant: 'usersCountersMatchHistory',
    },
    {
      name: 'users with any mismatch',
      mutate: (snapshot) => {
        snapshot.users.usersWithAnyMismatch = 1;
      },
      failedInvariant: 'usersCountersMatchHistory',
    },
    {
      name: 'positive wins delta',
      mutate: (snapshot) => {
        snapshot.users.totalWins = 3;
      },
      failedInvariant: 'usersCountersMatchHistory',
    },
    {
      name: 'negative losses delta',
      mutate: (snapshot) => {
        snapshot.users.historyLosses = 3;
      },
      failedInvariant: 'usersCountersMatchHistory',
    },
  ])('fails $name invariant', ({ mutate, failedInvariant }) => {
    const snapshot = baseSnapshot();
    mutate(snapshot);

    const report = buildBackfillReconciliationReport(snapshot);
    const failed = Object.entries(report.invariants)
      .filter(([, value]) => !value)
      .map(([name]) => name);

    expect(report.ok).toBe(false);
    expect(failed).toEqual([failedInvariant]);
  });

  it('maps all snapshot issue counters into the report', () => {
    const snapshot = baseSnapshot();
    snapshot.matches.duplicateGameIds = 1;
    snapshot.matches.backfillParticipantCountIssues = 2;
    snapshot.matches.backfillLegacyFieldIssues = 3;
    snapshot.matches.backfillExtraDataIssues = 4;
    snapshot.matches.backfillGameMismatchIssues = 5;
    snapshot.matches.liveDataIssues = 6;
    snapshot.matches.ratingSumIssues = 7;
    snapshot.matches.ratingCoverageIssues = 8;

    const report = buildBackfillReconciliationReport(snapshot);

    expect(report.matches.issues).toEqual({
      duplicateGameIds: 1,
      backfillParticipantCount: 2,
      backfillLegacyFields: 3,
      backfillExtraData: 4,
      backfillGameMismatch: 5,
      liveData: 6,
      ratingSum: 7,
      ratingCoverage: 8,
    });
  });
});

describe('backfill reconciliation collector', () => {
  it('collects a valid snapshot in batches with a stable cursor', async () => {
    const source = sourceFromArrays(baseData());

    const snapshot = await collectBackfillReconciliationSnapshot(source, { batchSize: 1, now });

    expect(snapshot).toEqual(baseSnapshot());
    expect(source.readGamesBatch.mock.calls).toEqual([
      [null, 1],
      ['g1', 1],
      ['g2', 1],
    ]);
    expect(source.readMatchesBatch.mock.calls).toEqual([
      [null, 1],
      ['m1', 1],
      ['m2', 1],
    ]);
    expect(source.readUsersBatch.mock.calls).toEqual([
      [null, 1],
      ['u1', 1],
      ['u2', 1],
    ]);
  });

  it('returns an ok report for shorter batches and defaults the timestamp', async () => {
    const report = await runBackfillReconciliation(sourceFromArrays(baseData()), {
      batchSize: 10,
      now,
    });

    expect(report.ok).toBe(true);
    expect(report.generatedAt).toBe(now.toISOString());

    const emptySource = sourceFromArrays({ games: [], matches: [], users: [] });
    const emptyReport = await runBackfillReconciliation(emptySource);

    expect(emptyReport.ok).toBe(true);
    expect(emptyReport.games).toEqual({ total: 0, eligible: 0, eligibleWithoutMatch: 0 });
    expect(emptyReport.matches).toMatchObject({ total: 0, live: 0, backfill: 0 });
    expect(emptyReport.usersCounters).toMatchObject({
      totalUsers: 0,
      usersTotalWins: 0,
      usersTotalLosses: 0,
      historyTotalWins: 0,
      historyTotalLosses: 0,
      winsDelta: 0,
      lossesDelta: 0,
    });

    const defaultOptionsSnapshot = await collectBackfillReconciliationSnapshot(sourceFromArrays(baseData()));
    const defaultAccumulator = createReconciliationAccumulator();

    expect(defaultOptionsSnapshot.games.total).toBe(2);
    expect(defaultAccumulator.toSnapshot(new Date()).games.total).toBe(0);
  });

  it('validates batch size before reading', async () => {
    const source = sourceFromArrays(baseData());

    await expect(collectBackfillReconciliationSnapshot(source, { batchSize: 0 })).rejects.toThrow(RangeError);
    expect(source.readGamesBatch).not.toHaveBeenCalled();
  });

  it('counts eligible games and missing matches while ignoring unrecoverable records', async () => {
    const games: ReconciliationGameRecord[] = [
      gameWithMatch(liveGameRecord(), false),
      gameWithMatch({ ...legacyGameRecord(), id: 'g2' }, true),
      gameWithMatch({ ...liveGameRecord(), id: 'g3', status: 'PENDING' }, false),
      gameWithMatch({ ...liveGameRecord(), id: 'g4', winnerId: null }, false),
      gameWithMatch({ ...liveGameRecord(), id: 'g5', winnerId: 'outsider' }, false),
    ];

    const snapshot = await collectBackfillReconciliationSnapshot(sourceFromArrays({ games, matches: [], users: [] }), {
      batchSize: 2,
      now,
    });

    expect(snapshot.games).toEqual({ total: 5, eligible: 2, eligibleWithoutMatch: 1 });
  });

  it('detects duplicate game ids and invalid table-less participants', () => {
    const duplicate = makeLiveMatch();
    const second = cloneMatch(makeLiveMatch());
    second.id = 'm3';
    const duplicateSnapshot = accumulate({ matches: [duplicate, second] });
    expect(duplicateSnapshot.matches.duplicateGameIds).toBe(1);
    expect(duplicateSnapshot.matches.total).toBe(2);

    const variants: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants.pop();
      },
      (match) => {
        match.participants[1]!.userId = match.participants[0]!.userId;
      },
      (match) => {
        match.participants[0]!.side = 'PLAYER2';
      },
      (match) => {
        match.participants[1]!.side = 'PLAYER1';
      },
      (match) => {
        match.participants[1]!.result = 'LOSS';
      },
      (match) => {
        match.participants[0]!.result = 'WIN';
      },
    ];

    for (const mutate of variants) {
      const match = cloneMatch(makeBackfillMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.backfillParticipantCountIssues).toBe(1);
    }
  });

  it('detects every legacy field and extra-data issue', () => {
    const fieldMutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants[0]!.ratingEligible = true;
      },
      (match) => {
        match.participants[0]!.hasShots = true;
      },
      (match) => {
        match.participants[0]!.hasShipStats = true;
      },
      (match) => {
        match.participants[0]!.hasBoards = true;
      },
      (match) => {
        match.participants[0]!.hasRating = true;
      },
      (match) => {
        match.participants[0]!.shots = 0;
      },
      (match) => {
        match.participants[0]!.hits = 0;
      },
      (match) => {
        match.participants[0]!.misses = 0;
      },
      (match) => {
        match.participants[0]!.ratingBefore = 1000;
      },
      (match) => {
        match.participants[0]!.ratingAfter = 1000;
      },
      (match) => {
        match.participants[0]!.ratingDelta = 0;
      },
    ];

    for (const mutate of fieldMutations) {
      const match = cloneMatch(makeBackfillMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.backfillLegacyFieldIssues).toBe(1);
    }

    const extraDataMutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants[0]!.shipStatSizes = [1];
      },
      (match) => {
        match.participants[0]!.snapshot = { fieldOwnerSide: 'PLAYER1', schemaVersion: 1 };
      },
      (match) => {
        match.ratingChanges = [{ userId: 'u1', before: 1000, delta: 16, after: 1016 }];
      },
    ];

    for (const mutate of extraDataMutations) {
      const match = cloneMatch(makeBackfillMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.backfillExtraDataIssues).toBe(1);
    }
  });

  it('detects backfill matches that do not match their source game', () => {
    expect(accumulate({ matches: [makeBackfillMatch()] }).matches.backfillGameMismatchIssues).toBe(0);

    const mutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.game = null;
      },
      (match) => {
        match.game = { ...match.game!, id: 'other' };
      },
      (match) => {
        match.game = { ...match.game!, status: 'PENDING' as unknown as 'FINISHED' };
      },
      (match) => {
        match.dataVersion = 2;
      },
      (match) => {
        match.participants[0]!.finishedAt = new Date('2026-12-28T11:11:00.000Z');
      },
    ];

    for (const mutate of mutations) {
      const match = cloneMatch(makeBackfillMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.backfillGameMismatchIssues).toBe(1);
    }
  });

  it('detects every missing or inconsistent LIVE field', () => {
    expect(accumulate({ matches: [makeLiveMatch()] }).matches.liveDataIssues).toBe(0);

    const mutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants.pop();
      },
      (match) => {
        match.participants[1]!.userId = match.participants[0]!.userId;
      },
      (match) => {
        match.participants[0]!.side = 'PLAYER2';
      },
      (match) => {
        match.participants[1]!.side = 'PLAYER1';
      },
      (match) => {
        match.participants[0]!.result = 'LOSS';
      },
      (match) => {
        match.participants[1]!.result = 'WIN';
      },
      (match) => {
        match.participants[0]!.finishedAt = new Date('2026-12-28T10:11:00.000Z');
      },
      (match) => {
        match.participants[0]!.hasShots = false;
      },
      (match) => {
        match.participants[0]!.shots = null;
      },
      (match) => {
        match.participants[0]!.shots = 1.5;
      },
      (match) => {
        match.participants[0]!.shots = -1;
      },
      (match) => {
        match.participants[0]!.hits = null;
      },
      (match) => {
        match.participants[0]!.misses = null;
      },
      (match) => {
        match.participants[0]!.shots = 4;
      },
      (match) => {
        match.participants[0]!.hasShipStats = false;
      },
      (match) => {
        match.participants[0]!.shipStatSizes = [1, 2, 3];
      },
      (match) => {
        match.participants[0]!.shipStatSizes = [1, 2, 2, 3];
      },
      (match) => {
        match.participants[0]!.hasBoards = false;
      },
      (match) => {
        match.participants[0]!.snapshot = null;
      },
      (match) => {
        match.participants[0]!.snapshot = { fieldOwnerSide: 'PLAYER1', schemaVersion: 2 };
      },
      (match) => {
        match.participants[0]!.snapshot = { fieldOwnerSide: 'PLAYER2', schemaVersion: 1 };
      },
    ];

    for (const [index, mutate] of mutations.entries()) {
      const match = cloneMatch(makeLiveMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.liveDataIssues, `mutation #${index}`).toBe(1);
    }
  });

  it('detects rating sum, change, arithmetic, and mirror issues', () => {
    expect(accumulate({ matches: [makeLiveMatch()] }).matches.ratingSumIssues).toBe(0);

    const mutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants[1]!.ratingEligible = false;
      },
      (match) => {
        match.participants.pop();
      },
      (match) => {
        match.participants[0]!.ratingBefore = null;
      },
      (match) => {
        match.participants[0]!.ratingAfter = null;
      },
      (match) => {
        match.participants[0]!.ratingDelta = null;
      },
      (match) => {
        match.participants[0]!.ratingDelta = 0;
        match.participants[0]!.ratingAfter = 1000;
      },
      (match) => {
        match.participants[0]!.ratingAfter = 1015;
      },
      (match) => {
        match.participants[1]!.ratingDelta = -15;
        match.participants[1]!.ratingAfter = 985;
      },
      (match) => {
        match.ratingChanges.pop();
      },
      (match) => {
        match.ratingChanges[1]!.userId = 'u1';
      },
      (match) => {
        match.ratingChanges[1]!.delta = -15;
      },
      (match) => {
        match.ratingChanges[1] = { userId: 'u3', before: 1000, delta: -16, after: 984 };
      },
      (match) => {
        match.ratingChanges[0]!.before = 999;
      },
      (match) => {
        match.ratingChanges[0]!.delta = 15;
        match.ratingChanges[1]!.delta = -15;
      },
      (match) => {
        match.ratingChanges[0]!.after = 1015;
      },
    ];

    for (const mutate of mutations) {
      const match = cloneMatch(makeLiveMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.ratingSumIssues).toBe(1);
    }

    const legacyWithChanges = cloneMatch(makeBackfillMatch());
    legacyWithChanges.ratingChanges = [{ userId: 'u1', before: 1000, delta: 16, after: 1016 }];
    expect(accumulate({ matches: [legacyWithChanges] }).matches.ratingSumIssues).toBe(1);
  });

  it('detects expected rating coverage for legacy and live matches', () => {
    expect(accumulate({ matches: [makeBackfillMatch()] }).matches.ratingCoverageIssues).toBe(0);
    expect(accumulate({ matches: [makeLiveMatch()] }).matches.ratingCoverageIssues).toBe(0);

    const legacyMutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants[0]!.ratingEligible = true;
      },
      (match) => {
        match.participants[0]!.hasRating = true;
      },
      (match) => {
        match.participants[0]!.ratingBefore = 1000;
      },
      (match) => {
        match.participants[0]!.ratingAfter = 1000;
      },
      (match) => {
        match.participants[0]!.ratingDelta = 1;
      },
      (match) => {
        match.ratingChanges = [{ userId: 'u1', before: 1000, delta: 16, after: 1016 }];
      },
    ];

    for (const mutate of legacyMutations) {
      const match = cloneMatch(makeBackfillMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.ratingCoverageIssues).toBe(1);
    }

    const liveMutations: Array<(match: ReconciliationMatchRecord) => void> = [
      (match) => {
        match.participants.pop();
      },
      (match) => {
        match.participants[0]!.ratingEligible = false;
      },
      (match) => {
        match.participants[0]!.hasRating = false;
      },
      (match) => {
        match.participants[0]!.ratingBefore = null;
      },
      (match) => {
        match.participants[0]!.ratingAfter = null;
      },
      (match) => {
        match.participants[0]!.ratingDelta = null;
      },
      (match) => {
        match.ratingChanges.pop();
      },
      (match) => {
        match.ratingChanges[1]!.userId = 'u1';
      },
      (match) => {
        match.ratingChanges[1] = { userId: 'u3', before: 1000, delta: -16, after: 984 };
      },
      (match) => {
        match.ratingChanges[0]!.before = 999;
      },
      (match) => {
        match.ratingChanges[0]!.delta = 15;
      },
      (match) => {
        match.ratingChanges[0]!.after = 1015;
      },
    ];

    for (const mutate of liveMutations) {
      const match = cloneMatch(makeLiveMatch());
      mutate(match);
      const snapshot = accumulate({ matches: [match] });
      expect(snapshot.matches.ratingCoverageIssues).toBe(1);
    }

    const liveWithoutGame = cloneMatch(makeLiveMatch());
    liveWithoutGame.game = null;
    for (const participant of liveWithoutGame.participants) {
      participant.ratingEligible = false;
      participant.hasRating = false;
      participant.ratingBefore = null;
      participant.ratingAfter = null;
      participant.ratingDelta = null;
    }
    liveWithoutGame.ratingChanges = [];
    expect(accumulate({ matches: [liveWithoutGame] }).matches.ratingCoverageIssues).toBe(0);

    const liveWithIneligibleGame = cloneMatch(makeLiveMatch());
    liveWithIneligibleGame.game = { ...liveWithIneligibleGame.game!, winnerId: null };
    for (const participant of liveWithIneligibleGame.participants) {
      participant.ratingEligible = false;
      participant.hasRating = false;
      participant.ratingBefore = null;
      participant.ratingAfter = null;
      participant.ratingDelta = null;
    }
    liveWithIneligibleGame.ratingChanges = [];
    expect(accumulate({ matches: [liveWithIneligibleGame] }).matches.ratingCoverageIssues).toBe(0);
  });

  it('reports user counter mismatches and history-only users', () => {
    const balancedWithExtraUser = accumulate({
      matches: [makeLiveMatch(), makeBackfillMatch()],
      users: [...baseUsers(), { id: 'u3', wins: 0, losses: 0 }],
    });

    expect(balancedWithExtraUser.users).toMatchObject({
      total: 3,
      usersWithWinsMismatch: 0,
      usersWithLossesMismatch: 0,
      usersWithAnyMismatch: 0,
    });

    const historyOnly = accumulate({ matches: [makeLiveMatch()] });

    expect(historyOnly.users).toMatchObject({
      total: 0,
      totalWins: 0,
      totalLosses: 0,
      historyWins: 1,
      historyLosses: 1,
      usersWithWinsMismatch: 1,
      usersWithLossesMismatch: 1,
      usersWithAnyMismatch: 2,
    });

    const winsOnly = accumulate({
      matches: [makeLiveMatch(), makeBackfillMatch()],
      users: [
        { id: 'u1', wins: 2, losses: 1 },
        { id: 'u2', wins: 1, losses: 1 },
      ],
    });

    expect(winsOnly.users).toMatchObject({
      usersWithWinsMismatch: 1,
      usersWithLossesMismatch: 0,
      usersWithAnyMismatch: 1,
    });

    const lossesOnly = accumulate({
      matches: [makeLiveMatch(), makeBackfillMatch()],
      users: [
        { id: 'u1', wins: 1, losses: 1 },
        { id: 'u2', wins: 1, losses: 2 },
      ],
    });

    expect(lossesOnly.users).toMatchObject({
      usersWithWinsMismatch: 0,
      usersWithLossesMismatch: 1,
      usersWithAnyMismatch: 1,
    });

    const bothMismatch = accumulate({
      matches: [makeLiveMatch()],
      users: [
        { id: 'u1', wins: 2, losses: 1 },
        { id: 'u2', wins: 0, losses: 1 },
      ],
    });

    expect(bothMismatch.users).toMatchObject({
      usersWithWinsMismatch: 1,
      usersWithLossesMismatch: 1,
      usersWithAnyMismatch: 1,
    });
  });
});
