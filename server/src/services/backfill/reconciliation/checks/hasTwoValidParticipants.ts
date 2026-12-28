import type { ReconciliationMatchParticipantRecord } from '../recordModel.js';

export function hasTwoValidParticipants(participants: ReconciliationMatchParticipantRecord[]): boolean {
  if (participants.length !== 2) {
    return false;
  }

  if (new Set(participants.map((participant) => participant.userId)).size !== 2) {
    return false;
  }

  const sides = new Set(participants.map((participant) => participant.side));

  if (!sides.has('PLAYER1') || !sides.has('PLAYER2')) {
    return false;
  }

  return (
    participants.some((participant) => participant.result === 'WIN') &&
    participants.some((participant) => participant.result === 'LOSS')
  );
}
