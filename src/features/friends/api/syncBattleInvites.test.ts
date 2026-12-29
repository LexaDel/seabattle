import type { Socket } from 'socket.io-client';

import { socketSessionManager } from '@/shared/api';
import { ERROR_CODES, INVITE_EVENTS, battleInviteSyncResultSchema } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { syncBattleInvites } from './syncBattleInvites';

const apiMocks = vi.hoisted(() => ({
  emitWithAck: vi.fn(),
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return { ...actual, emitWithAck: apiMocks.emitWithAck };
});

describe('syncBattleInvites', () => {
  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests invite:sync over the shared socket and returns validated snapshot', async () => {
    const socket = {} as Socket;
    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({ socket, status: 'online', error: null });
    const snapshot = { incoming: [], outgoing: [] };
    apiMocks.emitWithAck.mockResolvedValueOnce(snapshot);

    await expect(syncBattleInvites()).resolves.toEqual(snapshot);
    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(socket, INVITE_EVENTS.SYNC, {});
  });

  it('rejects invalid snapshot payloads with VALIDATION_ERROR', async () => {
    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
      socket: {} as Socket,
      status: 'online',
      error: null,
    });
    apiMocks.emitWithAck.mockResolvedValueOnce({ incoming: [{ bad: true }], outgoing: [] });

    expect(battleInviteSyncResultSchema.safeParse({ incoming: [], outgoing: [] }).success).toBe(true);
    await expect(syncBattleInvites()).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR });
  });

  it('propagates socket absence and ack errors', async () => {
    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({ socket: null, status: 'connecting', error: null });
    await expect(syncBattleInvites()).rejects.toMatchObject({ code: ERROR_CODES.NETWORK_ERROR });

    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
      socket: {} as Socket,
      status: 'online',
      error: null,
    });
    apiMocks.emitWithAck.mockRejectedValueOnce(new Error('rate limited'));
    await expect(syncBattleInvites()).rejects.toThrow('rate limited');
  });
});
