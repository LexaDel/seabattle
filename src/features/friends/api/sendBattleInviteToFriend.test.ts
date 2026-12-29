import type { BattleInviteView, RoomView } from '@seabattle/game-protocol';
import type { Socket } from 'socket.io-client';

import { storeLobbyRoomView } from '@/features/online-lobby';
import { socketSessionManager } from '@/shared/api';
import { ERROR_CODES, INVITE_EVENTS, ROOM_EVENTS } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sendBattleInviteToFriend } from './sendBattleInviteToFriend';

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

function makeInvite(overrides: Partial<BattleInviteView> = {}): BattleInviteView {
  return {
    id: 'inv-1',
    roomCode: 'ROOM0001',
    initiator: { userId: HOST_ID, displayName: 'Host' },
    invitee: { userId: 'friend-1', displayName: 'Friend' },
    status: 'PENDING',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    respondedAt: null,
    version: 0,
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

describe('sendBattleInviteToFriend', () => {
  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fails fast with NETWORK_ERROR when shared socket is missing', async () => {
    setSocket(null);
    await expect(sendBattleInviteToFriend({ inviteeId: 'friend-1', currentUserId: HOST_ID })).rejects.toMatchObject({
      code: ERROR_CODES.NETWORK_ERROR,
    });
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });

  it('reuses known PENDING room and sends invite:send only once', async () => {
    setSocket({});
    const known = makeRoom({ roomCode: 'ROOMREUS' });
    storeLobbyRoomView(known);
    const invite = makeInvite({ roomCode: known.roomCode });
    apiMocks.emitWithAck.mockResolvedValueOnce({ invite });

    const sent = await sendBattleInviteToFriend({ inviteeId: 'friend-1', currentUserId: HOST_ID });
    expect(sent).toEqual(invite);
    expect(apiMocks.emitWithAck).toHaveBeenCalledTimes(1);
    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), INVITE_EVENTS.SEND, {
      roomCode: known.roomCode,
      inviteeId: 'friend-1',
    });
  });

  it('creates room via room:create and then sends invite:send to new room', async () => {
    setSocket({});
    const created = makeRoom({ roomCode: 'ROOMNEW1' });
    const invite = makeInvite({ roomCode: created.roomCode });
    apiMocks.emitWithAck.mockResolvedValueOnce(created).mockResolvedValueOnce({ invite });

    const sent = await sendBattleInviteToFriend({ inviteeId: 'friend-1', currentUserId: HOST_ID });
    expect(sent).toEqual(invite);
    expect(apiMocks.emitWithAck).toHaveBeenNthCalledWith(1, expect.anything(), ROOM_EVENTS.CREATE, undefined);
    expect(apiMocks.emitWithAck).toHaveBeenNthCalledWith(2, expect.anything(), INVITE_EVENTS.SEND, {
      roomCode: created.roomCode,
      inviteeId: 'friend-1',
    });
  });

  it('recovers room on room:create CONFLICT and sends invite to recovered room', async () => {
    setSocket({});
    sessionStorage.setItem('seabattle.online.roomCode', 'ROOMRECO');
    const conflict = Object.assign(new Error('Player already has an active game'), { code: ERROR_CODES.CONFLICT });
    const recovered = makeRoom({ roomCode: 'ROOMRECO' });
    const invite = makeInvite({ roomCode: 'ROOMRECO' });
    apiMocks.emitWithAck
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce(recovered)
      .mockResolvedValueOnce({ invite });

    const sent = await sendBattleInviteToFriend({ inviteeId: 'friend-1', currentUserId: HOST_ID });
    expect(sent).toEqual(invite);
    expect(apiMocks.emitWithAck).toHaveBeenNthCalledWith(2, expect.anything(), ROOM_EVENTS.RECONNECT, {
      roomCode: 'ROOMRECO',
    });
    expect(apiMocks.emitWithAck).toHaveBeenNthCalledWith(3, expect.anything(), INVITE_EVENTS.SEND, {
      roomCode: 'ROOMRECO',
      inviteeId: 'friend-1',
    });
  });
});
