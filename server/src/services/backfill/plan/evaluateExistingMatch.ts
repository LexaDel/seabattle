import type {
  ExistingMatchDecision,
  ExistingMatchParticipant,
  ExistingMatchRecord,
  LegacyMatchParticipantPlan,
  LegacyMatchPlan,
} from './model.js';

export function evaluateExistingMatch(plan: LegacyMatchPlan, existing: ExistingMatchRecord): ExistingMatchDecision {
  if (existing.source === 'LIVE') {
    return { action: 'skip', reason: 'existing_live_match' };
  }

  const reasons: string[] = [];

  if (existing.dataVersion !== plan.dataVersion) {
    reasons.push('existing_data_version_mismatch');
  }

  if (existing.mode !== plan.mode) {
    reasons.push('existing_mode_mismatch');
  }

  if (existing.status !== plan.status) {
    reasons.push('existing_status_mismatch');
  }

  if (!sameNullableDate(existing.startedAt, plan.startedAt)) {
    reasons.push('existing_started_at_mismatch');
  }

  if (existing.finishedAt.getTime() !== plan.finishedAt.getTime()) {
    reasons.push('existing_finished_at_mismatch');
  }

  if (existing.durationSec !== plan.durationSec) {
    reasons.push('existing_duration_mismatch');
  }

  if (!sameParticipants(existing.participants, plan.participants)) {
    reasons.push('existing_participants_mismatch');
  }

  if (reasons.length > 0) {
    return { action: 'conflict', reasons };
  }

  return { action: 'skip', reason: 'existing_backfill_match' };
}

function sameNullableDate(left: Date | null, right: Date | null): boolean {
  if (left === null || right === null) {
    return left === right;
  }

  return left.getTime() === right.getTime();
}

function sameParticipants(existing: ExistingMatchParticipant[], planned: LegacyMatchParticipantPlan[]): boolean {
  if (existing.length !== planned.length) {
    return false;
  }

  return planned.every((participant) =>
    existing.some(
      (candidate) =>
        candidate.userId === participant.userId &&
        candidate.side === participant.side &&
        candidate.result === participant.result,
    ),
  );
}
