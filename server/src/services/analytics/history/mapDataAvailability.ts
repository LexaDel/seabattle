import type { DataAvailability } from './model.js';

export function mapDataAvailability(flags: {
  hasShots: boolean;
  hasShipStats: boolean;
  hasBoards: boolean;
  hasRating: boolean;
}): DataAvailability {
  return {
    shots: flags.hasShots,
    shipStats: flags.hasShipStats,
    boards: flags.hasBoards,
    rating: flags.hasRating,
  };
}
