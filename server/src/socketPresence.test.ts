import { FRIENDS_EVENTS, userRoom } from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';
import { io as ClientIo, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PresenceService } from './services/presence/index.js';

import { prisma } from './prisma.js';
import { createServerInstance } from './server.js';

const SECRET = 'socket-presence-secret-at-least-32-characters';
const GRACE_MS = 250;

vi.mock('./config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 3001,
    DATABASE_URL: 'postgresql://seabattle:seabattle@localhost:5432/seabattle',
    CLIENT_ORIGIN: 'http://localhost:4173',
    APP_URL: 'http://localhost:4173',
    LOG_LEVEL: 'silent',
    API_VERSION: 'v1',
    JWT_ACCESS_SECRET: 'socket-presence-secret-at-least-32-characters',
    ACCESS_TOKEN_TTL_SECONDS: 900,
    REFRESH_TOKEN_TTL_DAYS: 7,
    MAIL_PROVIDER: 'console',
    MAIL_FROM: 'Seabattle <no-reply@seabattle.local>',
    PRESENCE_GRACE_PERIOD_MS: 250,
    AUTH_BYPASS: false,
  },
}));

vi.mock('./prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    friendship: {
      findMany: vi.fn(),
    },
    friendRequest: {
      findMany: vi.fn(),
    },
    battleInvite: {
      findMany: vi.fn(),
    },
  },
}));

interface StoreUser {
  id: string;
  displayName: string;
  emailVerifiedAt: Date;
  presenceMode: 'AUTO' | 'INVISIBLE';
}

interface StoreFriendship {
  id: string;
  userLowId: string;
  userHighId: string;
  createdAt: Date;
}

const store: { users: Map<string, StoreUser>; friendships: StoreFriendship[] } = {
  users: new Map(),
  friendships: [],
};

interface PresenceEvent {
  userId: string;
  online: boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function addUser(id: string, displayName: string, mode: 'AUTO' | 'INVISIBLE' = 'AUTO'): StoreUser {
  const user: StoreUser = { id, displayName, emailVerifiedAt: new Date(), presenceMode: mode };
  store.users.set(id, user);
  return user;
}

function addFriendship(aId: string, bId: string): void {
  const userLowId = aId < bId ? aId : bId;
  const userHighId = aId < bId ? bId : aId;
  store.friendships.push({ id: `fs-${userLowId}-${userHighId}`, userLowId, userHighId, createdAt: new Date() });
}

const tokenFor = (userId: string) => jwt.sign({ userId }, SECRET, { expiresIn: '1h' });

function connectClient(client: ClientSocket): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    client.once('connect', () => resolve());
    client.once('connect_error', reject);
    client.connect();
  });
}

function disconnectClient(client: ClientSocket): Promise<void> {
  return new Promise<void>((resolve) => {
    if (!client.connected) {
      resolve();
      return;
    }
    client.once('disconnect', () => resolve());
    client.disconnect();
  });
}

describe('PresenceService integration with real server, sockets and HTTP', () => {
  let server: ReturnType<typeof createServerInstance>;
  let port: number;
  let clients: ClientSocket[] = [];

  function createClient(userId: string): { client: ClientSocket; events: PresenceEvent[] } {
    const client = ClientIo(`http://127.0.0.1:${port}`, {
      auth: { token: tokenFor(userId) },
      autoConnect: false,
      reconnection: false,
    });
    const events: PresenceEvent[] = [];
    client.on(FRIENDS_EVENTS.PRESENCE_UPDATED, (payload: PresenceEvent) => {
      events.push(payload);
    });
    clients.push(client);
    return { client, events };
  }

  function presence(): PresenceService {
    return server.app.get('presenceService') as PresenceService;
  }

  async function fetchFriendsOverview(requesterId: string) {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/friends`, {
      headers: { Authorization: `Bearer ${tokenFor(requesterId)}` },
    });
    const body = await response.json();
    return body.data as { friends: Array<{ userId: string; displayName: string; online: boolean }> };
  }

  async function patchPresenceMode(userId: string, mode: 'AUTO' | 'INVISIBLE') {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/friends/presence-mode`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenFor(userId)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    return {
      status: response.status,
      cacheControl: response.headers.get('cache-control'),
      body: await response.json(),
    };
  }

  beforeEach(async () => {
    store.users.clear();
    store.friendships.length = 0;

    vi.mocked(prisma.user.findUnique).mockImplementation(
      async (args?: { where?: { id?: string }; select?: Record<string, boolean> }) => {
        const id = args?.where?.id;
        const user = id ? store.users.get(id) : undefined;
        if (!user) return null;
        const select = args?.select;
        if (select?.emailVerifiedAt && !select?.presenceMode) return { emailVerifiedAt: user.emailVerifiedAt } as never;
        if (select?.presenceMode && !select?.emailVerifiedAt) return { presenceMode: user.presenceMode } as never;
        return { emailVerifiedAt: user.emailVerifiedAt, presenceMode: user.presenceMode } as never;
      },
    );

    vi.mocked(prisma.user.update).mockImplementation(
      async (args: { where: { id: string }; data: { presenceMode: 'AUTO' | 'INVISIBLE' } }) => {
        const user = store.users.get(args.where.id);
        if (!user) {
          throw Object.assign(new Error('Record not found'), { code: 'P2025' });
        }
        user.presenceMode = args.data.presenceMode;
        return { presenceMode: user.presenceMode } as never;
      },
    );

    vi.mocked(prisma.friendship.findMany).mockImplementation(
      async (args?: {
        where?: { OR?: Array<{ userLowId?: string; userHighId?: string }> };
        select?: Record<string, unknown>;
      }) => {
        let rows = [...store.friendships];
        const or = args?.where?.OR;
        if (or && or.length > 0) {
          rows = rows.filter((row) =>
            or.some(
              (cond) =>
                (cond.userLowId === undefined || row.userLowId === cond.userLowId) &&
                (cond.userHighId === undefined || row.userHighId === cond.userHighId),
            ),
          );
        }

        if (args?.select?.lowUser) {
          return rows.map((row) => {
            const low = store.users.get(row.userLowId)!;
            const high = store.users.get(row.userHighId)!;
            return {
              ...row,
              lowUser: { id: low.id, displayName: low.displayName, presenceMode: low.presenceMode },
              highUser: { id: high.id, displayName: high.displayName, presenceMode: high.presenceMode },
            } as never;
          });
        }

        return rows.map((row) => ({ userLowId: row.userLowId, userHighId: row.userHighId })) as never;
      },
    );
    vi.mocked(prisma.friendRequest.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.battleInvite.findMany).mockResolvedValue([] as never);

    server = createServerInstance();
    port = await server.start(0);
  });

  afterEach(async () => {
    for (const client of clients) {
      client.removeAllListeners();
      client.disconnect();
    }
    clients = [];
    await server.stop();
  });

  it('handles multi-tab, grace reconnect without flicker, real offline after grace and outsider isolation', async () => {
    const aId = 'presence-a-user';
    const bId = 'presence-b-friend';
    const cId = 'presence-c-outsider';
    addUser(aId, 'AliceP');
    addUser(bId, 'BobP');
    addUser(cId, 'CarolP');
    addFriendship(aId, bId);

    const b = createClient(bId);
    const c = createClient(cId);
    await Promise.all([connectClient(b.client), connectClient(c.client)]);

    // Tab 1 of A connects: only friend B receives online=true.
    const a1 = createClient(aId);
    await connectClient(a1.client);
    await vi.waitFor(() => expect(b.events).toHaveLength(1));
    expect(b.events[0]).toEqual({ userId: aId, online: true });
    expect(c.events).toEqual([]);
    expect(a1.events).toEqual([]);

    // Tab 2 connects: no duplicate online event.
    const a2 = createClient(aId);
    await connectClient(a2.client);
    await sleep(60);
    expect(b.events).toHaveLength(1);
    expect((await fetchFriendsOverview(bId)).friends).toEqual([{ userId: aId, displayName: 'AliceP', online: true }]);

    // Close only tab 1: still online (tab 2 alive).
    await disconnectClient(a1.client);
    await vi.waitFor(() => expect(presence().activeSocketCount(aId)).toBe(1));

    // Close tab 2 (last socket): grace period keeps user online immediately.
    await disconnectClient(a2.client);
    await vi.waitFor(() => expect(presence().activeSocketCount(aId)).toBe(0));
    expect(b.events).toHaveLength(1);
    expect((await fetchFriendsOverview(bId)).friends[0]?.online).toBe(true);

    // Reconnect inside grace window: no offline and no duplicate online, grace timer cancelled.
    const a3 = createClient(aId);
    await connectClient(a3.client);
    await vi.waitFor(() => expect(presence().activeSocketCount(aId)).toBe(1));
    await sleep(GRACE_MS + 100);
    expect(b.events).toHaveLength(1);
    expect((await fetchFriendsOverview(bId)).friends[0]?.online).toBe(true);

    // Final disconnect without reconnect: offline emitted once after grace.
    await disconnectClient(a3.client);
    await vi.waitFor(() => expect(b.events).toHaveLength(2), { timeout: 2_000 });
    expect(b.events[1]).toEqual({ userId: aId, online: false });
    expect(c.events).toEqual([]);
    await sleep(GRACE_MS + 60);
    expect(b.events).toHaveLength(2);
    expect((await fetchFriendsOverview(bId)).friends[0]?.online).toBe(false);
  });

  it('persists INVISIBLE via REST PATCH, never disconnects sockets, survives reconnect and stops after unfriend', async () => {
    const aId = 'inv-a-user';
    const bId = 'inv-b-friend';
    const cId = 'inv-c-outsider';
    addUser(aId, 'InvAlice');
    addUser(bId, 'InvBob');
    addUser(cId, 'InvCarol');
    addFriendship(aId, bId);

    const b = createClient(bId);
    const c = createClient(cId);
    await Promise.all([connectClient(b.client), connectClient(c.client)]);

    const a1 = createClient(aId);
    await connectClient(a1.client);
    await vi.waitFor(() => expect(b.events).toHaveLength(1));

    // PATCH INVISIBLE over real HTTP with real JWT: persisted in DB, push online=false to friends, socket stays connected.
    const invisiblePatch = await patchPresenceMode(aId, 'INVISIBLE');
    expect(invisiblePatch.status).toBe(200);
    expect(invisiblePatch.cacheControl).toBe('no-store');
    expect(invisiblePatch.body).toEqual({ success: true, data: { mode: 'INVISIBLE' } });
    expect(store.users.get(aId)?.presenceMode).toBe('INVISIBLE');

    await vi.waitFor(() => expect(b.events).toHaveLength(2));
    expect(b.events[1]).toEqual({ userId: aId, online: false });
    expect(a1.client.connected).toBe(true);
    expect(presence().activeSocketCount(aId)).toBe(1);
    expect(server.io.sockets.adapter.rooms.get(userRoom(aId))?.size).toBe(1);
    expect((await fetchFriendsOverview(bId)).friends[0]?.online).toBe(false);
    expect(c.events).toEqual([]);

    // Full disconnect and reconnect: presenceMode is loaded from persisted DB on handshake.
    await disconnectClient(a1.client);
    await vi.waitFor(() => expect(presence().activeSocketCount(aId)).toBe(0));

    const a2 = createClient(aId);
    await connectClient(a2.client);
    await vi.waitFor(() => expect(presence().activeSocketCount(aId)).toBe(1));
    await sleep(GRACE_MS + 100);
    expect(b.events).toHaveLength(2); // no online=true and no duplicate online=false
    expect((await fetchFriendsOverview(bId)).friends[0]?.online).toBe(false);

    // Switch back to AUTO while connected: friends see online=true.
    const autoPatch = await patchPresenceMode(aId, 'AUTO');
    expect(autoPatch.status).toBe(200);
    expect(autoPatch.body.data.mode).toBe('AUTO');
    await vi.waitFor(() => expect(b.events).toHaveLength(3));
    expect(b.events[2]).toEqual({ userId: aId, online: true });

    // Removing friendship stops presence delivery even for pending grace/expiry events.
    store.friendships.length = 0;
    await disconnectClient(a2.client);
    await sleep(GRACE_MS + 120);
    expect(b.events).toHaveLength(3);
    expect(c.events).toEqual([]);
  });
});
