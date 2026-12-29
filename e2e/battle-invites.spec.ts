import type { Page } from '@playwright/test';
import type { BattleInviteView, RoomView, SocketAck } from '@seabattle/game-protocol';

import { expect, test } from '@playwright/test';
import { INVITE_EVENTS, ROOM_EVENTS } from '@seabattle/game-protocol';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

import { openHome } from './helpers';

const WS_PORT = 3006;
const STORAGE_KEY = 'seabattle.auth.tokens';
const ROOM_CODE = 'ABC23456';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

const ALICE = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

const BOB = {
  id: 'user-2',
  email: 'bob@example.com',
  displayName: 'Bob',
  emailVerified: true,
};

type User = typeof ALICE;
type Ack<T> = (response: SocketAck<T>) => void;

async function seedUser(page: Page, user: User, friend: User): Promise<void> {
  await page.addInitScript(
    ({ key, tokens, wsUrl }) => {
      window.localStorage.setItem(key, JSON.stringify(tokens));
      window.seabattleWsUrl = wsUrl;
    },
    {
      key: STORAGE_KEY,
      tokens: { accessToken: user.id, refreshToken: `refresh-${user.id}` },
      wsUrl: `ws://localhost:${WS_PORT}`,
    },
  );

  await page.route('http://localhost:3001/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const pathname = new URL(route.request().url()).pathname;
    const headers = { ...CORS_HEADERS, 'Content-Type': 'application/json' };

    if (pathname === '/api/v1/auth/me') {
      await route.fulfill({ status: 200, headers, body: JSON.stringify({ success: true, data: user }) });
      return;
    }

    if (pathname === '/api/v1/auth/me/stats') {
      await route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify({ success: true, data: { wins: 1, losses: 0 } }),
      });
      return;
    }

    if (pathname === '/api/v1/friends') {
      await route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify({
          success: true,
          data: {
            friends: [{ userId: friend.id, displayName: friend.displayName, online: true }],
            incoming: [],
            outgoing: [],
          },
        }),
      });
      return;
    }

    if (pathname === '/api/v1/health') {
      await route.fulfill({ status: 200, headers, body: JSON.stringify({ status: 'ok' }) });
      return;
    }

    await route.fulfill({ status: 404, headers, body: JSON.stringify({ success: false, message: 'Not found' }) });
  });
}

const userRoom = (userId: string) => `user:${userId}`;

interface InviteServerHandle {
  close: () => Promise<void>;
  pushInvite: (initiatorName: string, createdOffsetMs?: number) => BattleInviteView;
  pushStatus: (inviteId: string, status: 'CANCELLED' | 'EXPIRED') => void;
}

async function startInviteServer(): Promise<InviteServerHandle> {
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  const invites = new Map<string, BattleInviteView>();
  let sequence = 0;
  let room: RoomView = createRoom([{ id: ALICE.id, displayName: ALICE.displayName, ready: false, connected: true }]);

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (token !== ALICE.id && token !== BOB.id) {
      next(new Error('Unauthorized'));
      return;
    }
    socket.data.userId = token;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    socket.join(userRoom(userId));

    socket.on(ROOM_EVENTS.CREATE, (_payload: unknown, ack: Ack<RoomView>) => {
      room = createRoom([{ id: ALICE.id, displayName: ALICE.displayName, ready: false, connected: true }]);
      void socket.join(room.roomCode);
      ack({ success: true, data: room });
      io.to(room.roomCode).emit(ROOM_EVENTS.STATE, room);
    });

    socket.on(
      INVITE_EVENTS.SEND,
      (payload: { roomCode: string; inviteeId: string }, ack: Ack<{ invite: BattleInviteView }>) => {
        sequence += 1;
        const now = new Date();
        const invite: BattleInviteView = {
          id: `invite-${sequence}`,
          roomCode: payload.roomCode,
          initiator: { userId: ALICE.id, displayName: ALICE.displayName },
          invitee: { userId: BOB.id, displayName: BOB.displayName },
          status: 'PENDING',
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 60_000).toISOString(),
          respondedAt: null,
          version: 0,
        };
        invites.set(invite.id, invite);
        ack({ success: true, data: { invite } });
        io.to(userRoom(invite.invitee.userId)).emit(INVITE_EVENTS.NEW, { invite });
      },
    );

    socket.on(INVITE_EVENTS.DECLINE, (payload: { inviteId: string }, ack: Ack<{ invite: BattleInviteView }>) => {
      const current = invites.get(payload.inviteId);
      if (current === undefined || current.status !== 'PENDING') {
        ack({ success: false, code: 'INVITE_NOT_PENDING', message: 'Invite is not pending' });
        return;
      }
      const declined: BattleInviteView = {
        ...current,
        status: 'DECLINED',
        respondedAt: new Date().toISOString(),
        version: current.version + 1,
      };
      invites.set(declined.id, declined);
      ack({ success: true, data: { invite: declined } });
      io.to(userRoom(declined.initiator.userId)).emit(INVITE_EVENTS.UPDATED, { invite: declined });
      io.to(userRoom(declined.invitee.userId)).emit(INVITE_EVENTS.UPDATED, { invite: declined });
    });

    socket.on(INVITE_EVENTS.ACCEPT, (payload: { inviteId: string }, ack: Ack<RoomView>) => {
      const current = invites.get(payload.inviteId);
      if (current === undefined || current.status !== 'PENDING') {
        ack({ success: false, code: 'INVITE_NOT_PENDING', message: 'Invite is not pending' });
        return;
      }

      room = createRoom([
        { id: ALICE.id, displayName: ALICE.displayName, ready: false, connected: true },
        { id: BOB.id, displayName: BOB.displayName, ready: false, connected: true },
      ]);
      const accepted: BattleInviteView = {
        ...current,
        status: 'ACCEPTED',
        respondedAt: new Date().toISOString(),
        version: current.version + 1,
      };
      invites.set(accepted.id, accepted);

      void (async () => {
        await socket.join(room.roomCode);
        io.to(room.roomCode).emit(ROOM_EVENTS.STATE, room);
        ack({ success: true, data: room });
        io.to(userRoom(accepted.initiator.userId)).emit(INVITE_EVENTS.UPDATED, { invite: accepted });
        io.to(userRoom(accepted.invitee.userId)).emit(INVITE_EVENTS.UPDATED, { invite: accepted });
      })();
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(WS_PORT, '127.0.0.1', () => resolve());
  });

  return {
    close: () =>
      new Promise<void>((resolve) => {
        io.close(() => resolve());
      }),
    pushInvite: (initiatorName: string, createdOffsetMs = 0) => {
      sequence += 1;
      const nowMs = Date.now();
      const invite: BattleInviteView = {
        id: `server-push-${sequence}`,
        roomCode: ROOM_CODE,
        initiator: { userId: `extra-user-${sequence}`, displayName: initiatorName },
        invitee: { userId: BOB.id, displayName: BOB.displayName },
        status: 'PENDING',
        createdAt: new Date(nowMs + createdOffsetMs).toISOString(),
        expiresAt: new Date(nowMs + 60_000).toISOString(),
        respondedAt: null,
        version: 0,
      };
      invites.set(invite.id, invite);
      io.to(userRoom(BOB.id)).emit(INVITE_EVENTS.NEW, { invite });
      return invite;
    },
    pushStatus: (inviteId: string, status: 'CANCELLED' | 'EXPIRED') => {
      const current = invites.get(inviteId);
      if (current === undefined) {
        return;
      }
      const updated: BattleInviteView = {
        ...current,
        status,
        respondedAt: new Date().toISOString(),
        version: current.version + 1,
      };
      invites.set(inviteId, updated);
      io.to(userRoom(BOB.id)).emit(INVITE_EVENTS.UPDATED, { invite: updated });
    },
  };
}

function createRoom(players: RoomView['players']): RoomView {
  return {
    roomCode: ROOM_CODE,
    status: 'PENDING',
    players,
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    game: null,
    placement: null,
  };
}

async function openFriendsAndInvite(host: Page): Promise<void> {
  await openHome(host);
  await host.getByRole('button', { name: ALICE.displayName, exact: true }).click();
  await expect(host).toHaveURL(/\/profile$/);
  await host.getByRole('tab', { name: 'Друзья' }).click();

  const friendsRegion = host.getByRole('region', { name: 'Список друзей' });
  await expect(friendsRegion).toBeVisible();
  await friendsRegion
    .locator('li')
    .filter({ hasText: BOB.displayName })
    .getByRole('button', { name: 'Пригласить в бой' })
    .click();

  await expect(friendsRegion.locator('li').filter({ hasText: BOB.displayName })).toContainText(
    'Приглашение отправлено',
  );
}

test('shows global invite modal on home page, ignores Escape and declines with server status to initiator', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const hostContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();
    await Promise.all([seedUser(host, ALICE, BOB), seedUser(guest, BOB, ALICE)]);
    await openHome(guest);

    await openFriendsAndInvite(host);

    await expect(guest).toHaveURL(/\/$/);
    const dialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(ALICE.displayName);
    await expect(dialog.getByRole('button', { name: 'Принять' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Отклонить' })).toBeVisible();

    await guest.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(guest).toHaveURL(/\/$/);

    await dialog.getByRole('button', { name: 'Отклонить' }).click();
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);

    await expect(
      host.getByRole('region', { name: 'Список друзей' }).locator('li').filter({ hasText: BOB.displayName }),
    ).toContainText('Игрок отклонил приглашение');
  } finally {
    await Promise.all([hostContext.close(), guestContext.close()]);
    await server.close();
  }
});

test('accepting global modal navigates both players to the same online lobby room', async ({ browser }) => {
  const server = await startInviteServer();
  const hostContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();
    await Promise.all([seedUser(host, ALICE, BOB), seedUser(guest, BOB, ALICE)]);
    await openHome(guest);

    await openFriendsAndInvite(host);

    const dialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Принять' }).click();

    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
    await expect(guest).toHaveURL(/\/online$/);
    await expect(guest.getByText(ROOM_CODE)).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Я готов' })).toBeEnabled();

    await expect(host).toHaveURL(/\/online$/);
    await expect(host.getByText(ROOM_CODE)).toBeVisible();
    await expect(host.getByRole('button', { name: 'Я готов' })).toBeEnabled();
  } finally {
    await Promise.all([hostContext.close(), guestContext.close()]);
    await server.close();
  }
});

test('queues multiple incoming invites in one window and handles decline and cancel pushes in order', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const guest = await guestContext.newPage();
    await seedUser(guest, BOB, ALICE);
    await openHome(guest);

    server.pushInvite('Первый Игрок', 0);
    const firstDialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(firstDialog).toBeVisible();
    await expect(firstDialog).toContainText('Первый Игрок');
    await expect(firstDialog).not.toContainText('Приглашение 1 из');

    const second = server.pushInvite('Второй Игрок', 10_000);
    await expect(guest.getByRole('dialog')).toHaveCount(1);
    await expect(firstDialog).toContainText('Первый Игрок');
    await expect(firstDialog).toContainText('Приглашение 1 из 2');

    await firstDialog.getByRole('button', { name: 'Отклонить' }).click();
    await expect(firstDialog).toContainText('Второй Игрок');
    await expect(firstDialog).not.toContainText('Приглашение 1 из');

    const third = server.pushInvite('Третий Игрок', 20_000);
    await expect(firstDialog).toContainText('Приглашение 1 из 2');
    await expect(firstDialog).toContainText('Второй Игрок');

    // Cancel second invite from server side -> queue advances to third without user action
    server.pushStatus(second.id, 'CANCELLED');
    await expect(firstDialog).toContainText('Третий Игрок');
    await expect(firstDialog).not.toContainText('Приглашение 1 из');

    // Expire third invite -> modal closes cleanly
    server.pushStatus(third.id, 'EXPIRED');
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
  } finally {
    await guestContext.close();
    await server.close();
  }
});

test('defers invite modal behind user AddFriend modal and opens it after user closes their modal', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const guest = await guestContext.newPage();
    await seedUser(guest, BOB, ALICE);
    await openHome(guest);

    await guest.getByRole('button', { name: BOB.displayName, exact: true }).click();
    await expect(guest).toHaveURL(/\/profile$/);
    await guest.getByRole('tab', { name: 'Друзья' }).click();
    await guest.getByRole('button', { name: 'Добавить друга', exact: true }).first().click();

    const addFriendDialog = guest.getByRole('dialog', { name: 'Добавить друга' });
    await expect(addFriendDialog).toBeVisible();

    server.pushInvite('Отложенный Игрок', 0);

    // Invite stays queued behind user's modal, does not stack another modal on top
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
    await expect(guest.getByRole('dialog')).toHaveCount(1);
    await expect(addFriendDialog).toBeVisible();

    // Close user's modal -> queued invite modal appears automatically
    await guest.keyboard.press('Escape');
    await expect(addFriendDialog).toHaveCount(0);

    const inviteDialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(inviteDialog).toBeVisible();
    await expect(inviteDialog).toContainText('Отложенный Игрок');
  } finally {
    await guestContext.close();
    await server.close();
  }
});
