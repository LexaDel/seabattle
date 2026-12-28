import type { Server as IoServer, Socket } from 'socket.io';

import { ERROR_CODES, INVITE_EVENTS, ROOM_EVENTS, type RoomView } from '@seabattle/game-protocol';
import { describe, expect, it, vi } from 'vitest';

import type { InviteService } from './services/invites/index.js';
import type { RoomService } from './services/room/room.service.js';

import { logger } from './logger.js';
import { registerInviteSocketHandlers } from './socketInvites.js';
import { ApiError } from './utils/ApiError.js';

type Handler = (payload: unknown, ack?: (response: unknown) => void) => void;

function makeRoomView(roomCode: string): RoomView {
  return {
    roomCode,
    status: 'PENDING',
    players: [],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: null,
    game: null,
    placement: null,
  };
}

function createSocketHarness() {
  const handlers: Record<string, Handler> = {};
  const socketEmit = vi.fn();
  const join = vi.fn(async () => {});
  const socket = {
    id: 'sock-test-1',
    on: vi.fn((event: string, cb: Handler) => {
      handlers[event] = cb;
    }),
    emit: socketEmit,
    join,
  } as unknown as Socket;

  const roomStateEmit = vi.fn();
  const io = {
    to: vi.fn(() => ({ emit: roomStateEmit })),
  } as unknown as IoServer;

  const roomService = {
    joinRoom: vi.fn(async (roomCode: string) => makeRoomView(roomCode)),
    reconnectRoom: vi.fn(async (roomCode: string) => makeRoomView(roomCode)),
  };

  const inviteService = {
    sendInvite: vi.fn(async () => ({ invite: { id: 'i1' }, created: true })),
    acceptInvite: vi.fn(),
    declineInvite: vi.fn(async () => ({ invite: { id: 'i1', status: 'DECLINED' } })),
    cancelInvite: vi.fn(async () => ({ invite: { id: 'i1', status: 'CANCELLED' } })),
  };

  registerInviteSocketHandlers(
    io,
    socket,
    'user-1',
    roomService as unknown as RoomService,
    inviteService as unknown as InviteService,
  );

  return { handlers, socketEmit, join, io, roomStateEmit, roomService, inviteService };
}

const flushMicrotasks = async () => {
  await new Promise((resolve) => setTimeout(resolve, 5));
};

describe('socketInvites handlers and ack mapping (unit)', () => {
  it('validates payloads with Zod returning VALIDATION_ERROR in SocketAck', async () => {
    const h = createSocketHarness();
    const ack = vi.fn();

    h.handlers[INVITE_EVENTS.SEND]!({ roomCode: 'bad', inviteeId: '' }, ack);
    await flushMicrotasks();
    expect(ack).toHaveBeenCalledWith(expect.objectContaining({ success: false, code: ERROR_CODES.VALIDATION_ERROR }));
    expect(h.inviteService.sendInvite).not.toHaveBeenCalled();

    h.handlers[INVITE_EVENTS.ACCEPT]!({ inviteId: '' }, ack);
    await flushMicrotasks();
    expect(ack).toHaveBeenLastCalledWith(
      expect.objectContaining({ success: false, code: ERROR_CODES.VALIDATION_ERROR }),
    );
  });

  it('maps invite:send/decline/cancel success acks to { invite } and accept ack to RoomView with socket.join and room:state', async () => {
    const h = createSocketHarness();

    const sendAck = vi.fn();
    h.handlers[INVITE_EVENTS.SEND]!({ roomCode: 'abc23456', inviteeId: 'invitee-1' }, sendAck);
    await flushMicrotasks();
    expect(sendAck).toHaveBeenCalledWith({ success: true, data: { invite: { id: 'i1' } } });

    h.inviteService.acceptInvite.mockImplementationOnce(async (_uid, _id, enterRoom) => enterRoom('ROOM0001', 'join'));
    const acceptAck = vi.fn();
    h.handlers[INVITE_EVENTS.ACCEPT]!({ inviteId: 'inv-1' }, acceptAck);
    await flushMicrotasks();
    expect(h.roomService.joinRoom).toHaveBeenCalledWith('ROOM0001', 'user-1', expect.anything());
    expect(h.join).toHaveBeenCalledWith('ROOM0001');
    expect(h.roomStateEmit).toHaveBeenCalledWith(ROOM_EVENTS.STATE, makeRoomView('ROOM0001'));
    expect(acceptAck).toHaveBeenCalledWith({ success: true, data: makeRoomView('ROOM0001') });

    // reconnect mode branch in enterRoom callback
    h.inviteService.acceptInvite.mockImplementationOnce(async (_uid, _id, enterRoom) =>
      enterRoom('ROOM0002', 'reconnect'),
    );
    const reconnectAck = vi.fn();
    h.handlers[INVITE_EVENTS.ACCEPT]!({ inviteId: 'inv-2' }, reconnectAck);
    await flushMicrotasks();
    expect(h.roomService.reconnectRoom).toHaveBeenCalledWith('ROOM0002', 'user-1', expect.anything());
    expect(reconnectAck).toHaveBeenCalledWith({ success: true, data: makeRoomView('ROOM0002') });

    const declineAck = vi.fn();
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, declineAck);
    await flushMicrotasks();
    expect(declineAck).toHaveBeenCalledWith({ success: true, data: { invite: { id: 'i1', status: 'DECLINED' } } });

    const cancelAck = vi.fn();
    h.handlers[INVITE_EVENTS.CANCEL]!({ inviteId: 'inv-1' }, cancelAck);
    await flushMicrotasks();
    expect(cancelAck).toHaveBeenCalledWith({ success: true, data: { invite: { id: 'i1', status: 'CANCELLED' } } });
  });

  it('maps ApiError, coded errors, unknown errors and non-Error throws safely, and never uses room:error when no ack given', async () => {
    const h = createSocketHarness();
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});

    // ApiError branch
    h.inviteService.declineInvite.mockRejectedValueOnce(
      new ApiError('Invite is no longer pending', 409, ERROR_CODES.INVITE_NOT_PENDING),
    );
    const ackApi = vi.fn();
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, ackApi);
    await flushMicrotasks();
    expect(ackApi).toHaveBeenCalledWith({
      success: false,
      message: 'Invite is no longer pending',
      code: ERROR_CODES.INVITE_NOT_PENDING,
    });

    // Non-ApiError with isErrorCode('code') branch
    h.inviteService.declineInvite.mockRejectedValueOnce(
      Object.assign(new Error('Coded failure'), { code: ERROR_CODES.CONFLICT }),
    );
    const ackCoded = vi.fn();
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, ackCoded);
    await flushMicrotasks();
    expect(ackCoded).toHaveBeenCalledWith({ success: false, message: 'Coded failure', code: ERROR_CODES.CONFLICT });

    // Unknown Error without code -> INTERNAL_ERROR with safe message, never leaks internal details, logs via logger.error.
    h.inviteService.declineInvite.mockRejectedValueOnce(new Error('SELECT secret FROM internal_table failed'));
    const ackUnknown = vi.fn();
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, ackUnknown);
    await flushMicrotasks();
    expect(ackUnknown).toHaveBeenCalledWith({
      success: false,
      message: 'Unexpected invite error',
      code: ERROR_CODES.INTERNAL_ERROR,
    });
    expect(errorSpy).toHaveBeenCalled();
    expect(errorSpy.mock.calls.at(-1)?.[1]).toMatchObject({ error: expect.stringContaining('internal_table') });

    // Non-Error throw (string and null) -> INTERNAL_ERROR with safe message, covers non-object guards.
    h.inviteService.declineInvite.mockRejectedValueOnce('string failure');
    const ackStr = vi.fn();
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, ackStr);
    await flushMicrotasks();
    expect(ackStr).toHaveBeenCalledWith({
      success: false,
      message: 'Unexpected invite error',
      code: ERROR_CODES.INTERNAL_ERROR,
    });

    h.inviteService.declineInvite.mockRejectedValueOnce(null);
    const ackNull = vi.fn();
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, ackNull);
    await flushMicrotasks();
    expect(ackNull).toHaveBeenCalledWith({
      success: false,
      message: 'Unexpected invite error',
      code: ERROR_CODES.INTERNAL_ERROR,
    });

    // Without ack callback: success and failure complete silently without emitting room:error.
    h.inviteService.declineInvite.mockResolvedValueOnce({ invite: { id: 'i1' } });
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, undefined);
    h.inviteService.declineInvite.mockRejectedValueOnce(new ApiError('bad', 400));
    h.handlers[INVITE_EVENTS.DECLINE]!({ inviteId: 'inv-1' }, undefined);
    await flushMicrotasks();
    expect(h.socketEmit).not.toHaveBeenCalled();
  });
});
