import type { RoomView } from '@seabattle/game-protocol';
import type { Socket } from 'socket.io-client';

import { socketSessionManager } from '@/shared/api';
import { ERROR_CODES, INVITE_EVENTS } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { acceptBattleInvite } from './acceptBattleInvite';

const apiMocks = vi.hoisted(() => ({
  emitWithAck: vi.fn(),
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return { ...actual, emitWithAck: apiMocks.emitWithAck };
});

function setSocket(value: unknown): void {
  vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
    socket: value as Socket | null,
    status: value === null ? 'connecting' : 'online',
    error: null,
  });
}

describe('acceptBattleInvite', () => {
  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends invite:accept via socket and returns RoomView', async () => {
    setSocket({});
    const room: RoomView = {
      roomCode: 'ABCDEFGH',
      status: 'PENDING',
      players: [
        { id: 'host-1', displayName: 'Host', ready: false, connected: true },
        { id: 'guest-1', displayName: 'Guest', ready: false, connected: true },
      ],
      winnerId: null,
      startedAt: null,
      finishedAt: null,
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      game: null,
      placement: null,
    };
    apiMocks.emitWithAck.mockResolvedValueOnce(room);

    const result = await acceptBattleInvite('inv-1');
    expect(result).toEqual(room);
    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), INVITE_EVENTS.ACCEPT, { inviteId: 'inv-1' });
  });

  it('fails fast with NETWORK_ERROR when shared socket is missing', async () => {
    setSocket(null);
    await expect(acceptBattleInvite('inv-1')).rejects.toMatchObject({ code: ERROR_CODES.NETWORK_ERROR });
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });
});
