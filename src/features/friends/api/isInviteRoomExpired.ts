import type { RoomView } from '@seabattle/game-protocol';

export function isInviteRoomExpired(room: RoomView): boolean {
  if (room.expiresAt === null) {
    return false;
  }
  const expiresAtMs = Date.parse(room.expiresAt);
  return !Number.isNaN(expiresAtMs) && expiresAtMs <= Date.now();
}
