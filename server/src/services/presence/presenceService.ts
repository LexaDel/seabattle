import { FRIENDS_EVENTS } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';

import { env } from '../../config/env.js';
import { logger } from '../../logger.js';
import { prisma as defaultPrisma } from '../../prisma.js';

export const DEFAULT_PRESENCE_GRACE_PERIOD_MS = 30_000;

export type PresenceVisibilityMode = 'AUTO' | 'INVISIBLE';

export type PresenceEmitter = (userId: string, event: string, payload: unknown) => void;
export type FriendIdsLoader = (userId: string) => Promise<string[]>;

export interface PresenceServiceOptions {
  gracePeriodMs?: number;
  client?: PrismaClient;
  listFriendIds?: FriendIdsLoader;
  emitToUser?: PresenceEmitter;
}

interface PresenceEntry {
  socketIds: Set<string>;
  graceTimer: NodeJS.Timeout | null;
  mode: PresenceVisibilityMode;
  // Last visible status queued for friends; prevents duplicate notifications under concurrency.
  visibleOnline: boolean;
}

export class PresenceService {
  private readonly entries = new Map<string, PresenceEntry>();
  private readonly queues = new Map<string, Promise<void>>();
  private readonly gracePeriodMs: number;
  private readonly client: PrismaClient;
  private listFriendIds?: FriendIdsLoader;
  private emitToUser: PresenceEmitter;
  private stopped = false;

  constructor(options: PresenceServiceOptions = {}) {
    this.gracePeriodMs = options.gracePeriodMs ?? env.PRESENCE_GRACE_PERIOD_MS ?? DEFAULT_PRESENCE_GRACE_PERIOD_MS;
    this.client = options.client ?? defaultPrisma;
    this.listFriendIds = options.listFriendIds;
    this.emitToUser = options.emitToUser ?? (() => {});
  }

  connect(userId: string, socketId: string, mode: PresenceVisibilityMode = 'AUTO'): void {
    if (this.stopped) {
      return;
    }

    const existing = this.entries.get(userId);
    const entry: PresenceEntry = existing ?? {
      socketIds: new Set<string>(),
      graceTimer: null,
      mode,
      visibleOnline: false,
    };

    if (entry.graceTimer) {
      clearTimeout(entry.graceTimer);
      entry.graceTimer = null;
    }

    entry.mode = mode;
    entry.socketIds.add(socketId);
    if (!existing) {
      this.entries.set(userId, entry);
    }

    this.applyVisibleState(userId, entry);
  }

  disconnect(userId: string, socketId: string): void {
    const entry = this.entries.get(userId);

    if (!entry) {
      return;
    }

    entry.socketIds.delete(socketId);

    // Other tabs/devices are still connected: user stays visible without any grace timer.
    if (entry.socketIds.size > 0 || entry.graceTimer !== null || this.stopped) {
      return;
    }

    entry.graceTimer = setTimeout(() => {
      this.expireGrace(userId);
    }, this.gracePeriodMs);
    entry.graceTimer.unref?.();
  }

  setMode(userId: string, mode: PresenceVisibilityMode): Promise<void> {
    if (this.stopped) {
      return Promise.resolve();
    }

    const entry = this.entries.get(userId);

    if (!entry) {
      return this.currentQueueTail(userId);
    }

    entry.mode = mode;
    this.applyVisibleState(userId, entry);
    return this.currentQueueTail(userId);
  }

  // Physical presence including active sockets and reconnect grace window (before INVISIBLE filtering).
  isPresent(userId: string): boolean {
    const entry = this.entries.get(userId);
    if (!entry) {
      return false;
    }

    return entry.socketIds.size > 0 || entry.graceTimer !== null;
  }

  activeSocketCount(userId: string): number {
    return this.entries.get(userId)?.socketIds.size ?? 0;
  }

  whenIdle(): Promise<void> {
    return Promise.all(this.queues.values()).then(() => undefined);
  }

  stop(): void {
    this.stopped = true;

    for (const entry of this.entries.values()) {
      if (entry.graceTimer) {
        clearTimeout(entry.graceTimer);
        entry.graceTimer = null;
      }
    }

    this.entries.clear();
    this.queues.clear();
    this.emitToUser = () => {};
  }

  private computeVisibleOnline(entry: PresenceEntry): boolean {
    return entry.mode !== 'INVISIBLE' && (entry.socketIds.size > 0 || entry.graceTimer !== null);
  }

  private applyVisibleState(userId: string, entry: PresenceEntry): void {
    const nextVisible = this.computeVisibleOnline(entry);

    if (nextVisible !== entry.visibleOnline) {
      entry.visibleOnline = nextVisible;
      this.enqueueNotification(userId, nextVisible);
    }
  }

  private expireGrace(userId: string): void {
    const entry = this.entries.get(userId);
    if (!entry) {
      return;
    }

    entry.graceTimer = null;
    this.applyVisibleState(userId, entry);

    if (entry.socketIds.size === 0) {
      this.entries.delete(userId);
    }
  }

  private currentQueueTail(userId: string): Promise<void> {
    return this.queues.get(userId) ?? Promise.resolve();
  }

  private enqueueNotification(userId: string, online: boolean): Promise<void> {
    const previous = this.queues.get(userId) ?? Promise.resolve();

    const task = previous.then(async () => {
      if (this.stopped) {
        return;
      }

      const friendIds = await this.loadFriendIds(userId);
      if (this.stopped || friendIds.length === 0) {
        return;
      }

      const payload = { userId, online };
      for (const friendId of new Set(friendIds)) {
        if (friendId === userId) {
          continue;
        }

        this.emitToUser(friendId, FRIENDS_EVENTS.PRESENCE_UPDATED, payload);
      }
    });

    const guarded = task.catch((error: unknown) => {
      logger.error('Failed to deliver friends presence update', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
    });

    this.queues.set(userId, guarded);
    void guarded.then(() => {
      if (this.queues.get(userId) === guarded) {
        this.queues.delete(userId);
      }
    });

    return guarded;
  }

  private loadFriendIds(userId: string): Promise<string[]> {
    if (this.listFriendIds) {
      return this.listFriendIds(userId);
    }

    return this.client.friendship
      .findMany({
        where: { OR: [{ userLowId: userId }, { userHighId: userId }] },
        select: { userLowId: true, userHighId: true },
      })
      .then((rows) => rows.map((row) => (row.userLowId === userId ? row.userHighId : row.userLowId)));
  }
}

export const defaultPresenceService = new PresenceService();
