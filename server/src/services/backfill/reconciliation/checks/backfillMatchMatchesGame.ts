import type { ReconciliationMatchRecord } from '../recordModel.js';

import { createLegacyMatchPlan, evaluateExistingMatch } from '../../plan/index.js';

export function backfillMatchMatchesGame(match: ReconciliationMatchRecord, now: Date): boolean {
  if (match.game === null || match.game.id !== match.gameId) {
    return false;
  }

  const plan = createLegacyMatchPlan(match.game, now);

  if (plan.category !== 'eligible') {
    return false;
  }

  const decision = evaluateExistingMatch(plan.match, {
    id: match.id,
    gameId: match.gameId,
    mode: match.mode,
    status: match.status,
    source: match.source,
    startedAt: match.startedAt,
    finishedAt: match.finishedAt,
    durationSec: match.durationSec,
    dataVersion: match.dataVersion,
    participants: match.participants.map((participant) => ({
      userId: participant.userId,
      side: participant.side,
      result: participant.result,
    })),
  });

  if (decision.action !== 'skip') {
    return false;
  }

  return match.participants.every((participant) => participant.finishedAt.getTime() === match.finishedAt.getTime());
}
