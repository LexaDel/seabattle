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
  const leave = vi.fn(async () => {});
  const socket = {
    id: 'sock-test-1',
    on: vi.fn((event: string, cb: Handler) => {
      handlers[event] = cb;
    }),
    emit: socketEmit,
    join,
    leave,
  } as unknown as Socket;

  const roomStateEmit = vi.fn();
  const io = {
    to: vi.fn(() => ({ emit: roomStateEmit })),
  } as unknown as IoServer;

  const roomService = {
    joinRoom: vi.fn(async (roomCode: string) => makeRoomView(roomCode)),
    reconnectRoom: vi.fn(async (roomCode: string) => makeRoomView(roomCode)),
    leaveRoom: vi.fn(async (roomCode: string) => ({ closed: false as const, view: makeRoomView(roomCode) })),
  };

  const inviteService = {
    sendInvite: vi.fn(async () => ({ invite: { id: 'i1' }, created: true })),
    acceptInvite: vi.fn(),
    declineInvite: vi.fn(async () => ({ invite: { id: 'i1', status: 'DECLINED' } })),
    cancelInvite: vi.fn(async () => ({ invite: { id: 'i1', status: 'CANCELLED' } })),
    listPendingForSync: vi.fn(async (): Promise<unknown> => ({ incoming: [], outgoing: [] })),
  };

  registerInviteSocketHandlers(
    io,
    socket,
    'user-1',
    roomService as unknown as RoomService,
    inviteService as unknown as InviteService,
  );

  return { handlers, socketEmit, join, leave, io, roomStateEmit, roomService, inviteService };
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

  it('passes rollback leaveRoom handler to accept that leaves room, emits state and always detaches socket', async () => {
    const h = createSocketHarness();
    h.inviteService.acceptInvite.mockImplementationOnce(
      async (
        _uid: string,
        _id: string,
        enterRoom: (code: string, mode: string) => Promise<unknown>,
        leaveRoom: (code: string) => Promise<void>,
      ) => {
        await enterRoom('ROOM0009', 'join');
        await leaveRoom('ROOM0009');
        return makeRoomView('ROOM0009');
      },
    );
    const ack = vi.fn();
    h.handlers[INVITE_EVENTS.ACCEPT]!({ inviteId: 'inv-rollback' }, ack);
    await flushMicrotasks();
    expect(h.roomService.leaveRoom).toHaveBeenCalledWith('ROOM0009', 'user-1', 'sock-test-1');
    expect(h.roomStateEmit).toHaveBeenCalledWith(ROOM_EVENTS.STATE, makeRoomView('ROOM0009'));
    expect(h.leave).toHaveBeenCalledWith('ROOM0009');
    expect(ack).toHaveBeenCalledWith({ success: true, data: makeRoomView('ROOM0009') });

    // Rollback closed room branch broadcasts room:closed and detaches socket.
    const hClosed = createSocketHarness();
    hClosed.roomService.leaveRoom.mockResolvedValueOnce({ closed: true, roomCode: 'ROOM0008' });
    hClosed.inviteService.acceptInvite.mockImplementationOnce(
      async (_uid: string, _id: string, _enterRoom: unknown, leaveRoom: (code: string) => Promise<void>) => {
        await leaveRoom('ROOM0008');
        return makeRoomView('ROOM0008');
      },
    );
    const ackClosed = vi.fn();
    hClosed.handlers[INVITE_EVENTS.ACCEPT]!({ inviteId: 'inv-closed' }, ackClosed);
    await flushMicrotasks();
    expect(hClosed.roomStateEmit).toHaveBeenCalledWith(ROOM_EVENTS.CLOSED, {
      roomCode: 'ROOM0008',
      reason: 'Host left the room',
    });
    expect(hClosed.leave).toHaveBeenCalledWith('ROOM0008');

    // Rollback leaveRoom throwing still detaches socket in finally and returns invite error ack.
    const h2 = createSocketHarness();
    h2.roomService.leaveRoom.mockRejectedValueOnce(new Error('room already gone'));
    h2.inviteService.acceptInvite.mockImplementationOnce(
      async (_uid: string, _id: string, _enterRoom: unknown, leaveRoom: (code: string) => Promise<void>) => {
        try {
          await leaveRoom('ROOM0010');
        } catch (err) {
          void err;
          throw new ApiError('Room is not accepting players', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
        }
        return makeRoomView('ROOM0010');
      },
    );
    const ack2 = vi.fn();
    h2.handlers[INVITE_EVENTS.ACCEPT]!({ inviteId: 'inv-gone' }, ack2);
    await flushMicrotasks();
    expect(h2.leave).toHaveBeenCalledWith('ROOM0010');
    expect(ack2).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE }),
    );
  });

  it('validates invite:sync with strict Zod and always uses the authenticated socket userId', async () => {
    const h = createSocketHarness();

    for (const badPayload of [
      { userId: 'spoof-user' },
      { initiatorId: 'spoof-user' },
      { incoming: [] },
      { userId: 'user-1' },
      'user-1',
      42,
      ['user-1'],
    ]) {
      const badAck = vi.fn();
      h.handlers[INVITE_EVENTS.SYNC]!(badPayload, badAck);
      await flushMicrotasks();
      expect(badAck).toHaveBeenCalledWith({
        success: false,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: expect.any(String) as unknown as string,
      });
    }
    expect(h.inviteService.listPendingForSync).not.toHaveBeenCalled();

    const syncResult = {
      incoming: [{ id: 'inv-in-1', status: 'PENDING' }],
      outgoing: [{ id: 'inv-out-1', status: 'PENDING' }],
    };
    h.inviteService.listPendingForSync.mockResolvedValueOnce(syncResult);
    const ackObject = vi.fn();
    h.handlers[INVITE_EVENTS.SYNC]!({}, ackObject);
    await flushMicrotasks();
    expect(h.inviteService.listPendingForSync).toHaveBeenNthCalledWith(1, 'user-1');
    expect(ackObject).toHaveBeenCalledWith({ success: true, data: syncResult });

    h.inviteService.listPendingForSync.mockResolvedValueOnce(syncResult);
    const ackUndefined = vi.fn();
    h.handlers[INVITE_EVENTS.SYNC]!(undefined, ackUndefined);
    await flushMicrotasks();
    expect(h.inviteService.listPendingForSync).toHaveBeenNthCalledWith(2, 'user-1');
    expect(ackUndefined).toHaveBeenCalledWith({ success: true, data: syncResult });

    h.inviteService.listPendingForSync.mockRejectedValueOnce(
      new ApiError('Too many requests', 429, ERROR_CODES.RATE_LIMITED),
    );
    const ackLimited = vi.fn();
    h.handlers[INVITE_EVENTS.SYNC]!({}, ackLimited);
    await flushMicrotasks();
    expect(ackLimited).toHaveBeenCalledWith({
      success: false,
      code: ERROR_CODES.RATE_LIMITED,
      message: 'Too many requests',
    });
  });

  it('rejects spoofed userId/initiatorId extra fields in invite payloads without calling service methods', async () => {
    const h = createSocketHarness();

    const spoofedSendPayloads = [
      { roomCode: 'abc23456', inviteeId: 'invitee-1', userId: 'spoof-user' },
      { roomCode: 'abc23456', inviteeId: 'invitee-1', initiatorId: 'spoof-user' },
      { roomCode: 'abc23456', inviteeId: 'invitee-1', initiatorId: 'spoof-user', userId: 'spoof-user' },
    ];
    for (const payload of spoofedSendPayloads) {
      const ack = vi.fn();
      h.handlers[INVITE_EVENTS.SEND]!(payload, ack);
      await flushMicrotasks();
      expect(ack).toHaveBeenCalledWith(expect.objectContaining({ success: false, code: ERROR_CODES.VALIDATION_ERROR }));
    }
    expect(h.inviteService.sendInvite).not.toHaveBeenCalled();

    const legitAck = vi.fn();
    h.handlers[INVITE_EVENTS.SEND]!({ roomCode: 'abc23456', inviteeId: 'invitee-1' }, legitAck);
    await flushMicrotasks();
    expect(h.inviteService.sendInvite).toHaveBeenCalledTimes(1);
    expect(h.inviteService.sendInvite).toHaveBeenCalledWith('user-1', 'ABC23456', 'invitee-1');

    for (const event of [INVITE_EVENTS.ACCEPT, INVITE_EVENTS.DECLINE, INVITE_EVENTS.CANCEL]) {
      const ack = vi.fn();
      h.handlers[event]!({ inviteId: 'inv-1', userId: 'spoof-user' }, ack);
      await flushMicrotasks();
      expect(ack).toHaveBeenCalledWith(expect.objectContaining({ success: false, code: ERROR_CODES.VALIDATION_ERROR }));
    }
    expect(h.inviteService.acceptInvite).not.toHaveBeenCalled();
    expect(h.inviteService.declineInvite).not.toHaveBeenCalled();
    expect(h.inviteService.cancelInvite).not.toHaveBeenCalled();
  });
});
