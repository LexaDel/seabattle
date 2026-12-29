import type { RoomView } from '@seabattle/game-protocol';

import { getCurrentLobbyRestoreCode, getCurrentLobbyRoom, storeLobbyRoomView } from '@/features/online-lobby';
import { ApiError, emitWithAck } from '@/shared/api';
import { ERROR_CODES, extractErrorCode, ROOM_EVENTS } from '@seabattle/game-protocol';

import { getBattleInviteSocket } from './getBattleInviteSocket';
import { isInviteRoomExpired } from './isInviteRoomExpired';
import { isReusableInviteRoom } from './isReusableInviteRoom';

function createRoomConflictError(room: RoomView): ApiError {
  if (room.status === 'IN_PROGRESS') {
    return new ApiError('Player already has an active game', 409, ERROR_CODES.CONFLICT);
  }
  return new ApiError('Room is full', 409, ERROR_CODES.CONFLICT);
}

export async function resolveInviteRoomForInvite(currentUserId?: string): Promise<string> {
  const socket = getBattleInviteSocket();
  const knownRoom = getCurrentLobbyRoom();

  if (knownRoom !== null) {
    if (isReusableInviteRoom(knownRoom, currentUserId)) {
      return knownRoom.roomCode;
    }

    if (knownRoom.status === 'IN_PROGRESS') {
      throw createRoomConflictError(knownRoom);
    }

    if (knownRoom.status === 'PENDING' && !isInviteRoomExpired(knownRoom)) {
      throw createRoomConflictError(knownRoom);
    }
  }

  try {
    const created = await emitWithAck<RoomView>(socket, ROOM_EVENTS.CREATE, undefined);
    storeLobbyRoomView(created);
    return created.roomCode;
  } catch (createError) {
    if (extractErrorCode(createError) !== ERROR_CODES.CONFLICT) {
      throw createError;
    }

    const restoreCode = getCurrentLobbyRestoreCode();
    if (restoreCode === null) {
      throw createError;
    }

    let recovered: RoomView | null = null;
    try {
      recovered = await emitWithAck<RoomView>(socket, ROOM_EVENTS.RECONNECT, { roomCode: restoreCode });
    } catch {
      recovered = null;
    }

    if (recovered === null) {
      throw createError;
    }

    storeLobbyRoomView(recovered);
    if (isReusableInviteRoom(recovered, currentUserId)) {
      return recovered.roomCode;
    }

    throw createRoomConflictError(recovered);
  }
}
