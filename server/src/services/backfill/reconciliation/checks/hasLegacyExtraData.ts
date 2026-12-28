import type { ReconciliationMatchRecord } from '../recordModel.js';

export function hasLegacyExtraData(match: ReconciliationMatchRecord): boolean {
  return (
    match.ratingChanges.length > 0 ||
    match.participants.some((participant) => participant.shipStatSizes.length > 0 || participant.snapshot !== null)
  );
}
