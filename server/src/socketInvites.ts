import type { ErrorCode } from '@seabattle/game-protocol';
import type { Server as IoServer, Socket } from 'socket.io';

import {
  ERROR_CODES,
  INVITE_EVENTS,
  isErrorCode,
  parseInviteIdPayload,
  parseInviteSendPayload,
  parseInviteSyncPayload,
  ROOM_EVENTS,
} from '@seabattle/game-protocol';

import type { InviteService } from './services/invites/index.js';
import type { RoomService } from './services/room/room.service.js';

import { logger } from './logger.js';
import { ApiError } from './utils/ApiError.js';

type InviteAck = (response: unknown) => void;

export function registerInviteSocketHandlers(
  io: IoServer,
  socket: Socket,
  userId: string,
  roomService: RoomService,
  inviteService: InviteService,
): void {
  socket.on(INVITE_EVENTS.SEND, (payload: unknown, ackValue?: unknown) => {
    void executeInviteAck(socket, ackValue, async () => {
      const parsed = parseInviteSendPayload(payload);
      const { invite } = await inviteService.sendInvite(userId, parsed.roomCode, parsed.inviteeId);
      return { invite };
    });
  });

  socket.on(INVITE_EVENTS.ACCEPT, (payload: unknown, ackValue?: unknown) => {
    void executeInviteAck(socket, ackValue, async () => {
      const { inviteId } = parseInviteIdPayload(payload);
      return inviteService.acceptInvite(
        userId,
        inviteId,
        async (roomCode, mode) => {
          const view =
            mode === 'reconnect'
              ? await roomService.reconnectRoom(roomCode, userId, socket.id)
              : await roomService.joinRoom(roomCode, userId, socket.id);

          // Same Socket.IO room attach + room:state broadcast as room:join / room:reconnect.
          await socket.join(view.roomCode);
          io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
          return view;
        },
        async (roomCode) => {
          // Roll back a join whose invite transition lost a concurrent cancel/unfriend/close.
          try {
            const result = await roomService.leaveRoom(roomCode, userId, socket.id);
            if (result.closed) {
              io.to(roomCode).emit(ROOM_EVENTS.CLOSED, { roomCode, reason: 'Host left the room' });
            } else {
              io.to(roomCode).emit(ROOM_EVENTS.STATE, result.view);
            }
          } finally {
            await socket.leave(roomCode);
          }
        },
      );
    });
  });

  socket.on(INVITE_EVENTS.DECLINE, (payload: unknown, ackValue?: unknown) => {
    void executeInviteAck(socket, ackValue, async () => {
      const { inviteId } = parseInviteIdPayload(payload);
      return inviteService.declineInvite(userId, inviteId);
    });
  });

  socket.on(INVITE_EVENTS.CANCEL, (payload: unknown, ackValue?: unknown) => {
    void executeInviteAck(socket, ackValue, async () => {
      const { inviteId } = parseInviteIdPayload(payload);
      return inviteService.cancelInvite(userId, inviteId);
    });
  });

  socket.on(INVITE_EVENTS.SYNC, (payload: unknown, ackValue?: unknown) => {
    void executeInviteAck(socket, ackValue, async () => {
      parseInviteSyncPayload(payload);
      return inviteService.listPendingForSync(userId);
    });
  });
}

async function executeInviteAck(_socket: Socket, ackValue: unknown, operation: () => Promise<unknown>): Promise<void> {
  try {
    const result = await operation();

    if (typeof ackValue === 'function') {
      (ackValue as InviteAck)({ success: true, data: result });
    }
  } catch (error) {
    const code = getSocketErrorCode(error);
    const message =
      error instanceof ApiError || (error instanceof Error && 'code' in error && isErrorCode(error.code))
        ? error.message
        : 'Unexpected invite error';

    if (code === ERROR_CODES.INTERNAL_ERROR) {
      logger.error('Unexpected battle invite socket failure', {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    if (typeof ackValue === 'function') {
      (ackValue as InviteAck)({ success: false, message, code });
    }
  }
}

function getSocketErrorCode(error: unknown): ErrorCode {
  if (error instanceof ApiError) {
    return error.code;
  }

  if (typeof error === 'object' && error !== null && 'code' in error && isErrorCode(error.code)) {
    return error.code;
  }

  return ERROR_CODES.INTERNAL_ERROR;
}
