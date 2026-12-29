import type { RoomView } from '@seabattle/game-protocol';
import type { Socket } from 'socket.io-client';

import { storeLobbyRoomView } from '@/features/online-lobby';
import { socketSessionManager } from '@/shared/api';
import { ERROR_CODES, ROOM_EVENTS } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useOnlineLobbyStore } from '../../online-lobby/model/onlineLobbyStore';
import { resolveInviteRoomForInvite } from './resolveInviteRoomForInvite';

const apiMocks = vi.hoisted(() => ({
  emitWithAck: vi.fn(),
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return { ...actual, emitWithAck: apiMocks.emitWithAck };
});

const HOST_ID = 'host-1';

function makeRoom(overrides: Partial<RoomView> = {}): RoomView {
  return {
    roomCode: 'ROOM0001',
    status: 'PENDING',
    players: [{ id: HOST_ID, displayName: 'Host', ready: false, connected: true }],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    game: null,
    placement: null,
    ...overrides,
  };
}

function setSocket(value: unknown): void {
  vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
    socket: value as Socket | null,
    status: value === null ? 'connecting' : 'online',
    error: null,
  });
}

describe('resolveInviteRoomForInvite', () => {
  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
    useOnlineLobbyStore.getState().reset();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fails fast with NETWORK_ERROR when shared socket is missing', async () => {
    setSocket(null);
    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toMatchObject({
      code: ERROR_CODES.NETWORK_ERROR,
    });
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });

  it('reuses known reusable PENDING room without calling room:create', async () => {
    setSocket({});
    const known = makeRoom({ roomCode: 'ROOMREUS' });
    storeLobbyRoomView(known);

    await expect(resolveInviteRoomForInvite(HOST_ID)).resolves.toBe('ROOMREUS');
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });

  it('rejects without room:create when known room is IN_PROGRESS or already full PENDING', async () => {
    setSocket({});
    storeLobbyRoomView(makeRoom({ status: 'IN_PROGRESS' }));
    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Player already has an active game',
    });

    storeLobbyRoomView(
      makeRoom({
        players: [
          { id: HOST_ID, displayName: 'Host', ready: false, connected: true },
          { id: 'p2', displayName: 'P2', ready: false, connected: true },
        ],
      }),
    );
    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Room is full',
    });
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });

  it('creates a room via room:create when known PENDING room expired or absent and stores it', async () => {
    setSocket({});
    storeLobbyRoomView(makeRoom({ roomCode: 'ROOMOLD1', expiresAt: new Date(Date.now() - 5_000).toISOString() }));

    const created = makeRoom({ roomCode: 'ROOMNEW1' });
    apiMocks.emitWithAck.mockResolvedValueOnce(created);

    await expect(resolveInviteRoomForInvite(HOST_ID)).resolves.toBe('ROOMNEW1');
    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), ROOM_EVENTS.CREATE, undefined);
    expect(sessionStorage.getItem('seabattle.online.roomCode')).toBe('ROOMNEW1');
  });

  it('propagates non-conflict room:create errors directly without recovery', async () => {
    setSocket({});
    const rateError = Object.assign(new Error('Too many requests'), { code: ERROR_CODES.RATE_LIMITED });
    apiMocks.emitWithAck.mockRejectedValueOnce(rateError);

    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toBe(rateError);
    expect(apiMocks.emitWithAck).toHaveBeenCalledTimes(1);
  });

  it('propagates CONFLICT from room:create when no restoreCode exists', async () => {
    setSocket({});
    const conflict = Object.assign(new Error('Player already has an active game'), { code: ERROR_CODES.CONFLICT });
    apiMocks.emitWithAck.mockRejectedValueOnce(conflict);

    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toBe(conflict);
    expect(apiMocks.emitWithAck).toHaveBeenCalledTimes(1);
  });

  it('recovers an existing PENDING room via room:reconnect on room:create CONFLICT', async () => {
    setSocket({});
    sessionStorage.setItem('seabattle.online.roomCode', 'ROOMRECO');
    const conflict = Object.assign(new Error('Player already has an active game'), { code: ERROR_CODES.CONFLICT });
    const recovered = makeRoom({ roomCode: 'ROOMRECO' });
    apiMocks.emitWithAck.mockRejectedValueOnce(conflict).mockResolvedValueOnce(recovered);

    await expect(resolveInviteRoomForInvite(HOST_ID)).resolves.toBe('ROOMRECO');
    expect(apiMocks.emitWithAck).toHaveBeenNthCalledWith(2, expect.anything(), ROOM_EVENTS.RECONNECT, {
      roomCode: 'ROOMRECO',
    });
  });

  it('handles failed reconnect, full recovered room and in-progress recovered room on room:create CONFLICT', async () => {
    setSocket({});
    sessionStorage.setItem('seabattle.online.roomCode', 'ROOMRECO');
    const conflict = Object.assign(new Error('Player already has an active game'), { code: ERROR_CODES.CONFLICT });

    apiMocks.emitWithAck.mockRejectedValueOnce(conflict).mockRejectedValueOnce(new Error('Room not found'));
    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toBe(conflict);

    useOnlineLobbyStore.getState().reset();
    const fullRoom = makeRoom({
      players: [
        { id: HOST_ID, displayName: 'Host', ready: false, connected: true },
        { id: 'other', displayName: 'Other', ready: false, connected: true },
      ],
    });
    apiMocks.emitWithAck.mockRejectedValueOnce(conflict).mockResolvedValueOnce(fullRoom);
    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Room is full',
    });

    useOnlineLobbyStore.getState().reset();
    const activeRoom = makeRoom({ status: 'IN_PROGRESS', expiresAt: null });
    apiMocks.emitWithAck.mockRejectedValueOnce(conflict).mockResolvedValueOnce(activeRoom);
    await expect(resolveInviteRoomForInvite(HOST_ID)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Player already has an active game',
    });
  });
});
