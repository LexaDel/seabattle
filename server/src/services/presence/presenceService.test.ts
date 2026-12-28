import { FRIENDS_EVENTS } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';

import { logger } from '../../logger.js';
import { DEFAULT_PRESENCE_GRACE_PERIOD_MS, PresenceService } from './presenceService.js';

interface EmittedItem {
  targetUserId: string;
  event: string;
  payload: unknown;
}

function createHarness(options: { gracePeriodMs?: number; friendIds?: string[] } = {}) {
  const emitted: EmittedItem[] = [];
  const listFriendIds = vi.fn(async (userId: string) => {
    void userId;
    return options.friendIds ?? ['friend-a', 'friend-b'];
  });
  const service = new PresenceService({
    gracePeriodMs: options.gracePeriodMs ?? DEFAULT_PRESENCE_GRACE_PERIOD_MS,
    listFriendIds,
    emitToUser: (targetUserId, event, payload) => {
      emitted.push({ targetUserId, event, payload });
    },
  });

  const payloadsFor = (targetUserId: string) =>
    emitted.filter((item) => item.targetUserId === targetUserId).map((item) => item.payload);

  return { service, emitted, listFriendIds, payloadsFor };
}

describe('PresenceService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('notifies only friends on first online and deduplicates multi-tab transitions', async () => {
    const { service, emitted, payloadsFor } = createHarness({ friendIds: ['f1', 'f2', 'f2', 'self-user'] });

    service.connect('self-user', 'sock-1', 'AUTO');
    await service.whenIdle();

    expect(emitted).toEqual([
      { targetUserId: 'f1', event: FRIENDS_EVENTS.PRESENCE_UPDATED, payload: { userId: 'self-user', online: true } },
      { targetUserId: 'f2', event: FRIENDS_EVENTS.PRESENCE_UPDATED, payload: { userId: 'self-user', online: true } },
    ]);
    expect(JSON.stringify(emitted)).not.toContain('email');
    expect(payloadsFor('self-user')).toEqual([]);
    expect(service.isPresent('self-user')).toBe(true);
    expect(service.activeSocketCount('self-user')).toBe(1);

    service.connect('self-user', 'sock-2', 'AUTO');
    await service.whenIdle();
    expect(emitted).toHaveLength(2);

    service.disconnect('self-user', 'sock-1');
    await vi.advanceTimersByTimeAsync(60_000);
    await service.whenIdle();
    expect(emitted).toHaveLength(2);
    expect(service.isPresent('self-user')).toBe(true);
    expect(service.activeSocketCount('self-user')).toBe(1);

    service.disconnect('self-user', 'sock-2');
    expect(service.activeSocketCount('self-user')).toBe(0);
    expect(service.isPresent('self-user')).toBe(true);

    service.stop();
  });

  it('keeps online across grace period (30s) and emits offline only after grace expires without reconnect', async () => {
    const { service, payloadsFor } = createHarness();

    service.connect('u1', 's1', 'AUTO');
    await service.whenIdle();
    expect(payloadsFor('friend-a')).toEqual([{ userId: 'u1', online: true }]);

    service.disconnect('u1', 's1');
    await vi.advanceTimersByTimeAsync(DEFAULT_PRESENCE_GRACE_PERIOD_MS - 1);
    await service.whenIdle();

    expect(service.isPresent('u1')).toBe(true);
    expect(payloadsFor('friend-a')).toEqual([{ userId: 'u1', online: true }]);

    await vi.advanceTimersByTimeAsync(1);
    await service.whenIdle();

    expect(service.isPresent('u1')).toBe(false);
    expect(payloadsFor('friend-a')).toEqual([
      { userId: 'u1', online: true },
      { userId: 'u1', online: false },
    ]);
    expect(payloadsFor('friend-b')).toHaveLength(2);

    service.stop();
  });

  it('does not emit offline or duplicate online when user reconnects within grace window', async () => {
    const { service, payloadsFor } = createHarness();

    service.connect('u1', 's1', 'AUTO');
    await service.whenIdle();
    service.disconnect('u1', 's1');

    await vi.advanceTimersByTimeAsync(5_000);
    service.connect('u1', 's2-reconnect', 'AUTO');
    await service.whenIdle();

    await vi.advanceTimersByTimeAsync(60_000);
    await service.whenIdle();

    expect(service.isPresent('u1')).toBe(true);
    expect(service.activeSocketCount('u1')).toBe(1);
    expect(payloadsFor('friend-a')).toEqual([{ userId: 'u1', online: true }]);

    service.stop();
  });

  it('INVISIBLE hides status from friends without closing sockets and survives reconnect and mode switches', async () => {
    const { service, payloadsFor } = createHarness();

    service.connect('invisible-user', 's1', 'INVISIBLE');
    await service.whenIdle();

    expect(service.activeSocketCount('invisible-user')).toBe(1);
    expect(service.isPresent('invisible-user')).toBe(true);
    expect(payloadsFor('friend-a')).toEqual([]);

    service.disconnect('invisible-user', 's1');
    await vi.advanceTimersByTimeAsync(30_000);
    await service.whenIdle();
    expect(payloadsFor('friend-a')).toEqual([]);

    service.connect('invisible-user', 's2', 'INVISIBLE');
    await service.whenIdle();
    expect(payloadsFor('friend-a')).toEqual([]);

    // AUTO -> visible online immediately (active socket), INVISIBLE -> hidden immediately.
    await service.setMode('invisible-user', 'AUTO');
    expect(payloadsFor('friend-a')).toEqual([{ userId: 'invisible-user', online: true }]);

    await service.setMode('invisible-user', 'INVISIBLE');
    expect(service.activeSocketCount('invisible-user')).toBe(1);
    expect(service.isPresent('invisible-user')).toBe(true);
    expect(payloadsFor('friend-a')).toEqual([
      { userId: 'invisible-user', online: true },
      { userId: 'invisible-user', online: false },
    ]);

    // Disconnect and grace expiry while INVISIBLE must not emit a duplicate offline.
    service.disconnect('invisible-user', 's2');
    await service.setMode('invisible-user', 'INVISIBLE');
    await vi.advanceTimersByTimeAsync(60_000);
    await service.whenIdle();
    expect(payloadsFor('friend-a')).toHaveLength(2);

    service.stop();
  });

  it('mode switch during grace window updates friends immediately and offline setMode on offline user is no-op', async () => {
    const { service, payloadsFor, listFriendIds } = createHarness();

    service.connect('u1', 's1', 'AUTO');
    await service.whenIdle();
    service.disconnect('u1', 's1');

    await service.setMode('u1', 'INVISIBLE');
    expect(payloadsFor('friend-a')).toEqual([
      { userId: 'u1', online: true },
      { userId: 'u1', online: false },
    ]);

    // In grace window switching back to AUTO restores visible online because grace still active.
    await service.setMode('u1', 'AUTO');
    expect(payloadsFor('friend-a')).toEqual([
      { userId: 'u1', online: true },
      { userId: 'u1', online: false },
      { userId: 'u1', online: true },
    ]);

    listFriendIds.mockClear();
    await service.setMode('offline-never-seen-user', 'INVISIBLE');
    expect(listFriendIds).not.toHaveBeenCalled();

    service.stop();
  });

  it('serializes queued notifications per user in transition order even when loader is slow', async () => {
    let resolveFirst!: (ids: string[]) => void;
    const firstLoaderCall = new Promise<string[]>((resolve) => {
      resolveFirst = resolve;
    });
    const listFriendIds = vi
      .fn()
      .mockImplementationOnce(() => firstLoaderCall)
      .mockResolvedValueOnce(['friend-1']);
    const order: boolean[] = [];

    const service = new PresenceService({
      gracePeriodMs: 1_000,
      listFriendIds,
      emitToUser: (_target, _event, payload) => {
        order.push((payload as { online: boolean }).online);
      },
    });

    service.connect('u1', 's1', 'AUTO');
    void service.setMode('u1', 'INVISIBLE');

    await Promise.resolve();
    expect(order).toEqual([]);

    resolveFirst(['friend-1']);
    await service.whenIdle();

    expect(order).toEqual([true, false]);
    service.stop();
  });

  it('handles loader failure without breaking subsequent queued updates and cleans queue map', async () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const listFriendIds = vi
      .fn()
      .mockRejectedValueOnce(new Error('db unavailable'))
      .mockResolvedValueOnce(['friend-1']);
    const emitted: string[] = [];

    const service = new PresenceService({
      gracePeriodMs: 1_000,
      listFriendIds,
      emitToUser: (_target, _event, payload) => {
        emitted.push((payload as { online: boolean }).online === true ? 'on' : 'off');
      },
    });

    service.connect('u1', 's1', 'AUTO');
    await service.whenIdle();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(emitted).toEqual([]);

    service.connect('u1', 's2', 'AUTO');
    await service.setMode('u1', 'INVISIBLE');
    await service.whenIdle();

    // u1 was still visible online in memory from s1; going INVISIBLE emits false.
    expect(emitted).toEqual(['off']);
    expect((service as unknown as { queues: Map<string, Promise<void>> }).queues.size).toBe(0);

    service.stop();
  });

  it('falls back to prisma friendship lookup when listFriendIds is not provided', async () => {
    const findMany = vi.fn(async () => [
      { userLowId: 'u1', userHighId: 'f-low' },
      { userLowId: 'f-high', userHighId: 'u1' },
    ]);
    const client = { friendship: { findMany } } as unknown as PrismaClient;
    const emitted: Array<[string, unknown]> = [];

    const service = new PresenceService({
      client,
      emitToUser: (targetUserId, _event, payload) => {
        emitted.push([targetUserId, payload]);
      },
    });

    service.connect('u1', 's1', 'AUTO');
    await service.whenIdle();

    expect(findMany).toHaveBeenCalledWith({
      where: { OR: [{ userLowId: 'u1' }, { userHighId: 'u1' }] },
      select: { userLowId: true, userHighId: true },
    });
    expect(emitted.map(([id]) => id).toSorted()).toEqual(['f-high', 'f-low']);
    service.stop();
  });

  it('stop() cancels grace timers, ignores late events and never emits after shutdown', async () => {
    const { service, emitted } = createHarness();

    service.connect('u1', 's1', 'AUTO');
    await service.whenIdle();
    expect(emitted.length).toBeGreaterThan(0);
    emitted.length = 0;

    service.disconnect('u1', 's1');
    service.stop();
    service.connect('u1', 's2', 'AUTO');

    await vi.advanceTimersByTimeAsync(120_000);
    await service.whenIdle();

    expect(emitted).toEqual([]);
    expect(service.isPresent('u1')).toBe(false);
  });
});
