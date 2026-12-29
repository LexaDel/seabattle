import type { RoomView } from '@seabattle/game-protocol';

import { ERROR_CODES, extractErrorCode } from '@seabattle/game-protocol';

export function findRecoverableJoinedRoom(
  error: unknown,
  inviteRoomCode: string,
  currentRoom: RoomView | null,
): RoomView | null {
  if (extractErrorCode(error) !== ERROR_CODES.NETWORK_ERROR || currentRoom === null) {
    return null;
  }

  if (
    currentRoom.roomCode !== inviteRoomCode ||
    currentRoom.status === 'FINISHED' ||
    currentRoom.status === 'FORFEITED'
  ) {
    return null;
  }

  return currentRoom;
}
