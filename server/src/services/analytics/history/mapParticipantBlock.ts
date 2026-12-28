import type { MatchParticipantBlock, ParticipantMapInput } from './model.js';

import { mapAccuracy } from './mapAccuracy.js';
import { mapDataAvailability } from './mapDataAvailability.js';
import { mapParticipantRating } from './mapParticipantRating.js';
import { mapShipStats } from './mapShipStats.js';

export function mapParticipantBlock(
  participant: ParticipantMapInput,
  shipStats?: Array<{ shipSize: number; count: number }>,
): MatchParticipantBlock {
  const hasShots = participant.hasShots;

  return {
    userId: participant.userId,
    displayName: participant.user.displayName,
    result: participant.result === 'WIN' ? 'win' : 'loss',
    shots: hasShots ? participant.shots : null,
    hits: hasShots ? participant.hits : null,
    misses: hasShots ? participant.misses : null,
    accuracy: mapAccuracy(participant.hasShots, participant.shots, participant.hits),
    rating: mapParticipantRating(participant),
    shipStats: mapShipStats(participant.hasShipStats, shipStats ?? null),
    dataAvailability: mapDataAvailability(participant),
  };
}
