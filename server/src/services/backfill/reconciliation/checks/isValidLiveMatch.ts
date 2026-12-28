import type { ReconciliationMatchParticipantRecord, ReconciliationMatchRecord } from '../recordModel.js';

import { hasTwoValidParticipants } from './hasTwoValidParticipants.js';

const EXPECTED_BOARD_SCHEMA_VERSION = 1;

export function isValidLiveMatch(match: ReconciliationMatchRecord): boolean {
  if (!hasTwoValidParticipants(match.participants)) {
    return false;
  }

  return match.participants.every((participant) => isLiveParticipantValid(match.finishedAt, participant));
}

function isLiveParticipantValid(matchFinishedAt: Date, participant: ReconciliationMatchParticipantRecord): boolean {
  if (participant.finishedAt.getTime() !== matchFinishedAt.getTime()) {
    return false;
  }

  if (
    !participant.hasShots ||
    !isNonNegativeInteger(participant.shots) ||
    !isNonNegativeInteger(participant.hits) ||
    !isNonNegativeInteger(participant.misses) ||
    participant.shots !== participant.hits + participant.misses
  ) {
    return false;
  }

  if (!participant.hasShipStats || !hasCompleteShipStats(participant.shipStatSizes)) {
    return false;
  }

  if (
    !participant.hasBoards ||
    participant.snapshot === null ||
    participant.snapshot.schemaVersion !== EXPECTED_BOARD_SCHEMA_VERSION ||
    participant.snapshot.fieldOwnerSide !== participant.side
  ) {
    return false;
  }

  return true;
}

function isNonNegativeInteger(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value >= 0;
}

function hasCompleteShipStats(sizes: number[]): boolean {
  return sizes.length === 4 && [1, 2, 3, 4].every((size) => sizes.includes(size));
}
