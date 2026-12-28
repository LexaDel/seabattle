import type { ReconciliationMatchParticipantRecord } from '../recordModel.js';

export function hasLegacyParticipantData(participants: ReconciliationMatchParticipantRecord[]): boolean {
  return participants.some(
    (participant) =>
      participant.ratingEligible ||
      participant.hasShots ||
      participant.hasShipStats ||
      participant.hasBoards ||
      participant.hasRating ||
      participant.shots !== null ||
      participant.hits !== null ||
      participant.misses !== null ||
      participant.ratingBefore !== null ||
      participant.ratingAfter !== null ||
      participant.ratingDelta !== null,
  );
}
