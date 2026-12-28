import { describe, expect, it } from 'vitest';

import type { LegacyGameRecord } from '../analytics/gameAudit/index.js';
import type { ExistingMatchRecord, LegacyMatchPlan } from './index.js';

import { BACKFILL_DATA_VERSION, createLegacyMatchPlan, evaluateExistingMatch } from './index.js';

const now = new Date('2026-12-28T12:00:00.000Z');

function legacyGame(overrides: Partial<LegacyGameRecord> = {}): LegacyGameRecord {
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

function eligiblePlan(overrides: Partial<LegacyGameRecord> = {}): LegacyMatchPlan {
  const plan = createLegacyMatchPlan(legacyGame(overrides), now);

  if (plan.category !== 'eligible') {
    throw new Error('Expected eligible plan');
  }

  return plan.match;
}

function existingMatch(plan: LegacyMatchPlan, overrides: Partial<ExistingMatchRecord> = {}): ExistingMatchRecord {
  return {
    id: 'match-1',
    gameId: plan.gameId,
    mode: plan.mode,
    status: plan.status,
    source: plan.source,
    startedAt: plan.startedAt,
    finishedAt: plan.finishedAt,
    durationSec: plan.durationSec,
    dataVersion: plan.dataVersion,
    participants: plan.participants.map((participant) => ({
      userId: participant.userId,
      side: participant.side,
      result: participant.result,
    })),
    ...overrides,
  };
}

describe('createLegacyMatchPlan', () => {
  it('builds a backfill match plan for an eligible finished game', () => {
    const plan = createLegacyMatchPlan(legacyGame(), now);

    expect(plan).toEqual({
      gameId: 'game-1',
      category: 'eligible',
      match: {
        gameId: 'game-1',
        mode: 'ONLINE',
        status: 'FINISHED',
        startedAt: new Date('2026-12-28T10:00:00.000Z'),
        finishedAt: new Date('2026-12-28T10:05:30.000Z'),
        durationSec: 330,
        dataVersion: BACKFILL_DATA_VERSION,
        source: 'BACKFILL',
        participants: [
          {
            userId: 'p1',
            side: 'PLAYER1',
            result: 'WIN',
            shots: null,
            hits: null,
            misses: null,
            ratingEligible: false,
            ratingBefore: null,
            ratingAfter: null,
            ratingDelta: null,
            finishedAt: new Date('2026-12-28T10:05:30.000Z'),
            hasShots: false,
            hasShipStats: false,
            hasBoards: false,
            hasRating: false,
          },
          {
            userId: 'p2',
            side: 'PLAYER2',
            result: 'LOSS',
            shots: null,
            hits: null,
            misses: null,
            ratingEligible: false,
            ratingBefore: null,
            ratingAfter: null,
            ratingDelta: null,
            finishedAt: new Date('2026-12-28T10:05:30.000Z'),
            hasShots: false,
            hasShipStats: false,
            hasBoards: false,
            hasRating: false,
          },
        ],
      },
    });
  });

  it('supports forfeited games won by player 2 and missing start date', () => {
    const plan = createLegacyMatchPlan(
      legacyGame({
        status: 'FORFEITED',
        winnerId: 'p2',
        startedAt: null,
      }),
      now,
    );

    expect(plan.category).toBe('eligible');

    if (plan.category !== 'eligible') {
      return;
    }

    expect(plan.match.status).toBe('FORFEITED');
    expect(plan.match.startedAt).toBeNull();
    expect(plan.match.durationSec).toBeNull();
    expect(plan.match.participants.map(({ side, result }) => ({ side, result }))).toEqual([
      { side: 'PLAYER1', result: 'LOSS' },
      { side: 'PLAYER2', result: 'WIN' },
    ]);
  });

  it('returns rejections for non-eligible games', () => {
    expect(createLegacyMatchPlan(legacyGame({ status: 'PENDING' }), now)).toEqual({
      gameId: 'game-1',
      category: 'skip-unfinished',
      reasons: ['status_pending'],
    });
    expect(createLegacyMatchPlan(legacyGame({ winnerId: null }), now)).toEqual({
      gameId: 'game-1',
      category: 'skip-incomplete',
      reasons: ['missing_winner'],
    });
    expect(createLegacyMatchPlan(legacyGame({ winnerId: 'outsider' }), now)).toEqual({
      gameId: 'game-1',
      category: 'conflict',
      reasons: ['winner_not_participant'],
    });
  });
});

describe('evaluateExistingMatch', () => {
  it('skips existing LIVE matches without touching them', () => {
    const plan = eligiblePlan();

    expect(evaluateExistingMatch(plan, existingMatch(plan, { source: 'LIVE' }))).toEqual({
      action: 'skip',
      reason: 'existing_live_match',
    });
  });

  it('skips matching BACKFILL matches regardless of participant ordering', () => {
    const plan = eligiblePlan();
    const participants = existingMatch(plan).participants.toReversed();

    expect(evaluateExistingMatch(plan, existingMatch(plan, { participants }))).toEqual({
      action: 'skip',
      reason: 'existing_backfill_match',
    });
  });

  it('handles nullable startedAt equality', () => {
    const plan = eligiblePlan({ startedAt: null });

    expect(evaluateExistingMatch(plan, existingMatch(plan))).toEqual({
      action: 'skip',
      reason: 'existing_backfill_match',
    });
    expect(
      evaluateExistingMatch(plan, existingMatch(plan, { startedAt: new Date('2026-12-28T10:00:00.000Z') })),
    ).toEqual({
      action: 'conflict',
      reasons: ['existing_started_at_mismatch'],
    });
    expect(evaluateExistingMatch(eligiblePlan(), existingMatch(eligiblePlan(), { startedAt: null }))).toEqual({
      action: 'conflict',
      reasons: ['existing_started_at_mismatch'],
    });
  });

  it('reports each metadata conflict and the existing data version mismatch', () => {
    const plan = eligiblePlan();

    expect(evaluateExistingMatch(plan, existingMatch(plan, { dataVersion: 2 }))).toEqual({
      action: 'conflict',
      reasons: ['existing_data_version_mismatch'],
    });
    expect(evaluateExistingMatch(plan, existingMatch(plan, { mode: 'LOCAL' as unknown as 'ONLINE' }))).toEqual({
      action: 'conflict',
      reasons: ['existing_mode_mismatch'],
    });
    expect(evaluateExistingMatch(plan, existingMatch(plan, { status: 'FORFEITED' }))).toEqual({
      action: 'conflict',
      reasons: ['existing_status_mismatch'],
    });
    expect(
      evaluateExistingMatch(plan, existingMatch(plan, { finishedAt: new Date('2026-12-28T10:06:00.000Z') })),
    ).toEqual({
      action: 'conflict',
      reasons: ['existing_finished_at_mismatch'],
    });
    expect(evaluateExistingMatch(plan, existingMatch(plan, { durationSec: 0 }))).toEqual({
      action: 'conflict',
      reasons: ['existing_duration_mismatch'],
    });
  });

  it('reports participant mismatch for length, userId, side, and result', () => {
    const plan = eligiblePlan();
    const base = existingMatch(plan);

    expect(evaluateExistingMatch(plan, existingMatch(plan, { participants: base.participants.slice(0, 1) }))).toEqual({
      action: 'conflict',
      reasons: ['existing_participants_mismatch'],
    });
    expect(
      evaluateExistingMatch(plan, {
        ...base,
        participants: [{ ...base.participants[0], userId: 'other' }, base.participants[1]],
      }),
    ).toEqual({
      action: 'conflict',
      reasons: ['existing_participants_mismatch'],
    });
    expect(
      evaluateExistingMatch(plan, {
        ...base,
        participants: [{ ...base.participants[0], side: 'PLAYER2' }, base.participants[1]],
      }),
    ).toEqual({
      action: 'conflict',
      reasons: ['existing_participants_mismatch'],
    });
    expect(
      evaluateExistingMatch(plan, {
        ...base,
        participants: [{ ...base.participants[0], result: 'LOSS' }, base.participants[1]],
      }),
    ).toEqual({
      action: 'conflict',
      reasons: ['existing_participants_mismatch'],
    });
  });

  it('collects all conflicting reasons together', () => {
    const plan = eligiblePlan();

    expect(
      evaluateExistingMatch(plan, {
        ...existingMatch(plan),
        dataVersion: 2,
        status: 'FORFEITED',
        durationSec: null,
      }),
    ).toEqual({
      action: 'conflict',
      reasons: ['existing_data_version_mismatch', 'existing_status_mismatch', 'existing_duration_mismatch'],
    });
  });
});
