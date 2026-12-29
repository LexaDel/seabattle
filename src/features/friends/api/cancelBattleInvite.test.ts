import type { BattleInviteView } from '@seabattle/game-protocol';
import type { Socket } from 'socket.io-client';

import { socketSessionManager } from '@/shared/api';
import { ERROR_CODES, INVITE_EVENTS } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cancelBattleInvite } from './cancelBattleInvite';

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

describe('cancelBattleInvite', () => {
  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends invite:cancel via socket and returns invite', async () => {
    setSocket({});
    const cancelled: BattleInviteView = {
      id: 'inv-1',
      roomCode: 'ROOM0001',
      initiator: { userId: 'me', displayName: 'Me' },
      invitee: { userId: 'friend-1', displayName: 'Friend' },
      status: 'CANCELLED',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      respondedAt: new Date().toISOString(),
      version: 1,
    };
    apiMocks.emitWithAck.mockResolvedValueOnce({ invite: cancelled });

    const result = await cancelBattleInvite('inv-1');
    expect(result).toEqual(cancelled);
    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), INVITE_EVENTS.CANCEL, { inviteId: 'inv-1' });
  });

  it('fails fast with NETWORK_ERROR when shared socket is missing', async () => {
    setSocket(null);
    await expect(cancelBattleInvite('inv-1')).rejects.toMatchObject({ code: ERROR_CODES.NETWORK_ERROR });
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });
});
