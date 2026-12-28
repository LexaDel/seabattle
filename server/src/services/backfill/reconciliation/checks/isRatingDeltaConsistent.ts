import type { ReconciliationMatchRecord } from '../recordModel.js';

export function isRatingDeltaConsistent(match: ReconciliationMatchRecord): boolean {
  const ratingParticipants = match.participants.filter((participant) => participant.ratingEligible);

  if (ratingParticipants.length === 0 && match.ratingChanges.length === 0) {
    return true;
  }

  if (match.participants.length !== 2 || ratingParticipants.length !== 2) {
    return false;
  }

  let participantDeltaSum = 0;

  for (const participant of ratingParticipants) {
    if (
      participant.ratingBefore === null ||
      participant.ratingAfter === null ||
      participant.ratingDelta === null ||
      participant.ratingDelta === 0 ||
      participant.ratingAfter !== participant.ratingBefore + participant.ratingDelta
    ) {
      return false;
    }

    participantDeltaSum += participant.ratingDelta;
  }

  if (participantDeltaSum !== 0) {
    return false;
  }

  if (match.ratingChanges.length !== 2) {
    return false;
  }

  if (new Set(match.ratingChanges.map((change) => change.userId)).size !== 2) {
    return false;
  }

  if (match.ratingChanges.reduce((sum, change) => sum + change.delta, 0) !== 0) {
    return false;
  }

  for (const participant of ratingParticipants) {
    const change = match.ratingChanges.find((candidate) => candidate.userId === participant.userId);

    if (
      !change ||
      change.before !== participant.ratingBefore ||
      change.delta !== participant.ratingDelta ||
      change.after !== participant.ratingAfter
    ) {
      return false;
    }
  }

  return true;
}
