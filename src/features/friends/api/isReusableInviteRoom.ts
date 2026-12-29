import type { RoomView } from '@seabattle/game-protocol';

import { isInviteRoomExpired } from './isInviteRoomExpired';

export function isReusableInviteRoom(room: RoomView, currentUserId?: string): boolean {
  if (room.status !== 'PENDING' || room.players.length !== 1 || isInviteRoomExpired(room)) {
    return false;
  }

  return !(currentUserId !== undefined && currentUserId !== '' && room.players[0]?.id !== currentUserId);
}
