import { describe, expect, it } from 'vitest';

import {
  assertKnownStatus,
  classifyLegacyGame,
  createGameAuditAccumulator,
  type LegacyGameRecord,
} from './gameAudit/index.js';

const now = new Date('2026-12-28T12:00:00.000Z');

function game(overrides: Partial<LegacyGameRecord> = {}): LegacyGameRecord {
  return {
    id: 'game-1',
    status: 'FINISHED',
    player1Id: 'p1',
    player2Id: 'p2',
    winnerId: 'p1',
    startedAt: new Date('2026-12-28T10:00:00.000Z'),
    finishedAt: new Date('2026-12-28T10:05:30.000Z'),
    ...overrides,
  };
}

describe('classifyLegacyGame', () => {
  it('marks pending and in-progress games as unfinished', () => {
    expect(classifyLegacyGame(game({ status: 'PENDING' }), now)).toEqual({
      category: 'skip-unfinished',
      reasons: ['status_pending'],
      durationSec: null,
    });
    expect(classifyLegacyGame(game({ status: 'IN_PROGRESS' }), now)).toEqual({
      category: 'skip-unfinished',
      reasons: ['status_in_progress'],
      durationSec: null,
    });
  });

  it('accepts eligible finished and forfeited games with duration', () => {
    expect(classifyLegacyGame(game(), now)).toEqual({
      category: 'eligible',
      reasons: [],
      durationSec: 330,
    });
    expect(classifyLegacyGame(game({ status: 'FORFEITED', winnerId: 'p2' }), now)).toEqual({
      category: 'eligible',
      reasons: [],
      durationSec: 330,
    });
  });

  it('keeps eligible game without startedAt but leaves duration unknown', () => {
    expect(classifyLegacyGame(game({ startedAt: null }), now)).toEqual({
      category: 'eligible',
      reasons: [],
      durationSec: null,
    });
  });

  it('skips finished games with incomplete data', () => {
    expect(classifyLegacyGame(game({ player2Id: null }), now)).toEqual({
      category: 'skip-incomplete',
      reasons: ['missing_player2'],
      durationSec: null,
    });
    expect(classifyLegacyGame(game({ winnerId: null, status: 'FORFEITED' }), now)).toEqual({
      category: 'skip-incomplete',
      reasons: ['missing_winner'],
      durationSec: null,
    });
    expect(classifyLegacyGame(game({ finishedAt: null }), now)).toEqual({
      category: 'skip-incomplete',
      reasons: ['missing_finished_at'],
      durationSec: null,
    });
  });

  it('reports conflicting games', () => {
    expect(classifyLegacyGame(game({ player2Id: 'p1' }), now)).toEqual({
      category: 'conflict',
      reasons: ['duplicate_participant'],
      durationSec: null,
    });
    expect(classifyLegacyGame(game({ winnerId: 'p3' }), now)).toEqual({
      category: 'conflict',
      reasons: ['winner_not_participant'],
      durationSec: null,
    });
    expect(
      classifyLegacyGame(
        game({
          startedAt: new Date('2026-12-28T10:10:00.000Z'),
          finishedAt: new Date('2026-12-28T10:00:00.000Z'),
        }),
        now,
      ),
    ).toEqual({
      category: 'conflict',
      reasons: ['finished_before_started'],
      durationSec: null,
    });
    expect(classifyLegacyGame(game({ finishedAt: new Date('2026-12-28T13:00:00.000Z') }), now)).toEqual({
      category: 'conflict',
      reasons: ['finished_in_future'],
      durationSec: null,
    });
  });
});

describe('createGameAuditAccumulator', () => {
  it('aggregates anonymous audit report without leaking private data', () => {
    const audit = createGameAuditAccumulator(now);

    audit.add(game({ id: 'g1' }));
    audit.add(game({ id: 'g2', status: 'FORFEITED', startedAt: null }));
    audit.add(game({ id: 'g3', status: 'PENDING', finishedAt: null, winnerId: null, player2Id: null }));
    audit.add(game({ id: 'g4', winnerId: null, status: 'FINISHED' }));
    audit.add(game({ id: 'g5', winnerId: 'p3' }));

    const report = audit.toReport({ generatedAt: now });

    expect(report).toEqual({
      generatedAt: now.toISOString(),
      readOnly: true,
      totals: {
        games: 5,
        byStatus: { PENDING: 1, IN_PROGRESS: 0, FINISHED: 3, FORFEITED: 1 },
      },
      dataQuality: {
        missingPlayer2Id: 1,
        missingWinnerId: 2,
        missingStartedAt: 1,
        missingFinishedAt: 1,
      },
      dateRange: {
        earliestFinishedAt: '2026-12-28T10:05:30.000Z',
        latestFinishedAt: '2026-12-28T10:05:30.000Z',
      },
      timeDistribution: {
        byMonth: { '2026-12': 4 },
      },
      classification: {
        eligible: 2,
        skipUnfinished: 1,
        skipIncomplete: 1,
        conflict: 1,
      },
      durations: {
        eligibleWithDuration: 1,
        eligibleWithoutStart: 1,
      },
      reasons: {
        status_pending: 1,
        missing_winner: 1,
        winner_not_participant: 1,
      },
      reasonsByCategory: {
        eligible: {},
        'skip-unfinished': { status_pending: 1 },
        'skip-incomplete': { missing_winner: 1 },
        conflict: { winner_not_participant: 1 },
      },
      examples: [
        {
          category: 'eligible',
          status: 'FINISHED',
          reasons: [],
          durationSec: 330,
        },
        {
          category: 'skip-unfinished',
          status: 'PENDING',
          reasons: ['status_pending'],
          durationSec: null,
        },
        {
          category: 'skip-incomplete',
          status: 'FINISHED',
          reasons: ['missing_winner'],
          durationSec: null,
        },
        {
          category: 'conflict',
          status: 'FINISHED',
          reasons: ['winner_not_participant'],
          durationSec: null,
        },
      ],
    });
    expect(JSON.stringify(report)).not.toContain('p1');
    expect(JSON.stringify(report)).not.toContain('g1');
  });

  it('groups finished games by UTC month and limits anonymous examples per category', () => {
    const audit = createGameAuditAccumulator(now, { maxExamplesPerCategory: 1 });

    audit.add(
      game({
        id: 'g1',
        finishedAt: new Date('2026-02-01T00:00:00.000Z'),
        startedAt: new Date('2026-02-01T00:00:00.000Z'),
      }),
    );
    audit.add(
      game({
        id: 'g2',
        finishedAt: new Date('2026-01-01T00:00:00.000Z'),
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    );
    audit.add(
      game({
        id: 'g3',
        status: 'FORFEITED',
        finishedAt: new Date('2026-01-02T00:00:00.000Z'),
        startedAt: new Date('2026-01-02T00:00:00.000Z'),
        winnerId: null,
      }),
    );

    const report = audit.toReport();

    expect(report.timeDistribution.byMonth).toEqual({ '2026-01': 2, '2026-02': 1 });
    expect(report.examples).toHaveLength(2);
    expect(report.examples[0]).toEqual({
      category: 'eligible',
      status: 'FINISHED',
      reasons: [],
      durationSec: 0,
    });
    expect(report.examples[1]?.category).toBe('skip-incomplete');
    expect(JSON.stringify(report.examples)).not.toContain('g1');
    expect(JSON.stringify(report.examples)).not.toContain('2026-02-01');
  });

  it('supports zero examples and rejects invalid example limit', () => {
    const audit = createGameAuditAccumulator(now, { maxExamplesPerCategory: 0 });
    audit.add(game());

    expect(audit.toReport().examples).toEqual([]);
    expect(() => createGameAuditAccumulator(now, { maxExamplesPerCategory: -1 })).toThrow(RangeError);
    expect(() => createGameAuditAccumulator(now, { maxExamplesPerCategory: 1.5 })).toThrow(RangeError);
  });

  it('returns empty report for empty database', () => {
    const report = createGameAuditAccumulator(now).toReport();

    expect(report.totals.games).toBe(0);
    expect(report.dateRange).toEqual({ earliestFinishedAt: null, latestFinishedAt: null });
    expect(report.timeDistribution).toEqual({ byMonth: {} });
    expect(report.examples).toEqual([]);
  });

  it('recognises only supported statuses', () => {
    expect(assertKnownStatus('FINISHED')).toBe(true);
    expect(assertKnownStatus('UNKNOWN')).toBe(false);
  });
});
