import type { RatingTriple } from './model.js';

export function mapParticipantRating(participant: {
  hasRating: boolean;
  ratingBefore: number | null;
  ratingAfter: number | null;
  ratingDelta: number | null;
}): RatingTriple | null {
  if (
    !participant.hasRating ||
    participant.ratingBefore === null ||
    participant.ratingAfter === null ||
    participant.ratingDelta === null
  ) {
    return null;
  }

  return {
    before: participant.ratingBefore,
    after: participant.ratingAfter,
    delta: participant.ratingDelta,
  };
}
