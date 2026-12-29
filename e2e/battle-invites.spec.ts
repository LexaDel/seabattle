import type { Page } from '@playwright/test';
import type { BattleInviteView, RoomView, SocketAck } from '@seabattle/game-protocol';

import { expect, test } from '@playwright/test';
import { INVITE_EVENTS, ROOM_EVENTS } from '@seabattle/game-protocol';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

import { openHome } from './helpers';

const STORAGE_KEY = 'seabattle.auth.tokens';
const ROOM_CODE = 'ABC23456';
const BOB_ROOM_CODE = 'BCD23456';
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

async function seedUser(page: Page, user: User, friend: User, wsUrl: string): Promise<void> {
  await page.addInitScript(
    ({ key, tokens, wsUrl: socketUrl }) => {
      window.localStorage.setItem(key, JSON.stringify(tokens));
      window.seabattleWsUrl = socketUrl;
    },
    {
      key: STORAGE_KEY,
      tokens: { accessToken: user.id, refreshToken: `refresh-${user.id}` },
      wsUrl,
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
  wsUrl: string;
  close: () => Promise<void>;
  pushInvite: (initiatorName: string, createdOffsetMs?: number, ttlMs?: number) => BattleInviteView;
  pushStatus: (inviteId: string, status: 'CANCELLED' | 'EXPIRED') => void;
  setAcceptAckDelay: (ms: number) => void;
  failNextAcceptWithConflict: () => void;
}

async function startInviteServer(): Promise<InviteServerHandle> {
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  const invites = new Map<string, BattleInviteView>();
  const rooms = new Map<string, RoomView>([
    [ROOM_CODE, createRoom([{ id: ALICE.id, displayName: ALICE.displayName, ready: false, connected: true }])],
  ]);
  let sequence = 0;
  let acceptAckDelayMs = 0;
  let failNextAccept = false;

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
      const creator = userId === BOB.id ? BOB : ALICE;
      const code = userId === BOB.id ? BOB_ROOM_CODE : ROOM_CODE;
      const created: RoomView = {
        ...createRoom([{ id: creator.id, displayName: creator.displayName, ready: false, connected: true }]),
        roomCode: code,
      };
      rooms.set(code, created);
      void socket.join(code);
      ack({ success: true, data: created });
      io.to(code).emit(ROOM_EVENTS.STATE, created);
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
      if (failNextAccept) {
        failNextAccept = false;
        // Same as production server on active-game conflict: invite stays PENDING, room untouched.
        ack({ success: false, code: 'CONFLICT', message: 'Player already has an active game' });
        return;
      }

      const current = invites.get(payload.inviteId);
      if (current === undefined || current.status !== 'PENDING') {
        ack({ success: false, code: 'INVITE_NOT_PENDING', message: 'Invite is not pending' });
        return;
      }

      const targetRoom = rooms.get(current.roomCode) ?? createRoom([]);
      const joinedRoom: RoomView = {
        ...targetRoom,
        players: [
          { id: ALICE.id, displayName: ALICE.displayName, ready: false, connected: true },
          { id: BOB.id, displayName: BOB.displayName, ready: false, connected: true },
        ],
      };
      rooms.set(joinedRoom.roomCode, joinedRoom);
      const accepted: BattleInviteView = {
        ...current,
        status: 'ACCEPTED',
        respondedAt: new Date().toISOString(),
        version: current.version + 1,
      };
      invites.set(accepted.id, accepted);

      void (async () => {
        await socket.join(joinedRoom.roomCode);
        // Production order: room:state and invite:updated ACCEPTED are emitted BEFORE the ack packet.
        io.to(joinedRoom.roomCode).emit(ROOM_EVENTS.STATE, joinedRoom);
        io.to(userRoom(accepted.initiator.userId)).emit(INVITE_EVENTS.UPDATED, { invite: accepted });
        io.to(userRoom(accepted.invitee.userId)).emit(INVITE_EVENTS.UPDATED, { invite: accepted });
        if (acceptAckDelayMs > 0) {
          await new Promise((resolve) => {
            setTimeout(resolve, acceptAckDelayMs);
          });
        }
        ack({ success: true, data: joinedRoom });
      })();
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const address = httpServer.address() as { port: number };

  return {
    wsUrl: `ws://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve) => {
        io.close(() => resolve());
      }),
    setAcceptAckDelay: (ms: number) => {
      acceptAckDelayMs = ms;
    },
    failNextAcceptWithConflict: () => {
      failNextAccept = true;
    },
    pushInvite: (initiatorName: string, createdOffsetMs = 0, ttlMs = 60_000) => {
      sequence += 1;
      const nowMs = Date.now();
      const invite: BattleInviteView = {
        id: `server-push-${sequence}`,
        roomCode: ROOM_CODE,
        initiator: { userId: `extra-user-${sequence}`, displayName: initiatorName },
        invitee: { userId: BOB.id, displayName: BOB.displayName },
        status: 'PENDING',
        createdAt: new Date(nowMs + createdOffsetMs).toISOString(),
        expiresAt: new Date(nowMs + ttlMs).toISOString(),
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
    await Promise.all([seedUser(host, ALICE, BOB, server.wsUrl), seedUser(guest, BOB, ALICE, server.wsUrl)]);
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

    // Invitee sees unobtrusive non-modal status after own decline; modal stays closed.
    await expect(guest.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
      'Приглашение от Alice отклонено',
    );

    const bobRow = host
      .getByRole('region', { name: 'Список друзей' })
      .locator('li')
      .filter({ hasText: BOB.displayName });
    await expect(bobRow).toContainText('Игрок отклонил приглашение');
    // Initiator can invite again after decline without any forced modal/banner blocking them.
    await expect(bobRow.getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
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
    await Promise.all([seedUser(host, ALICE, BOB, server.wsUrl), seedUser(guest, BOB, ALICE, server.wsUrl)]);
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

test('shows accept pending until ack and then opens the invite room lobby even if invitee was already on /online', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const guest = await guestContext.newPage();
    await seedUser(guest, BOB, ALICE, server.wsUrl);
    await guest.goto('/online');
    await expect(guest).toHaveURL(/\/online$/);
    const createRoomButton = guest.getByRole('button', { name: 'Создать комнату' });
    await expect(createRoomButton).toBeEnabled();

    server.setAcceptAckDelay(900);
    server.pushInvite(ALICE.displayName, 0);

    const dialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Принять' }).click();

    // Server already sent room:state and invite:updated ACCEPTED, but ack is still pending.
    await expect(dialog.getByRole('button', { name: 'Принимаем…' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Отклонить' })).toBeDisabled();
    await expect(dialog.getByRole('status').filter({ hasText: 'подключаем вас к комнате' })).toBeVisible();
    await expect(dialog).toContainText(ALICE.displayName);
    await expect(guest.getByRole('dialog')).toHaveCount(1);

    // After ack modal closes and the lobby shows the invited room (both players, ready button enabled).
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
    await expect(guest).toHaveURL(/\/online$/);
    await expect(guest.getByText(ROOM_CODE)).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Я готов' })).toBeEnabled();
  } finally {
    await guestContext.close();
    await server.close();
  }
});

test('keeps invitee in current online lobby and room on accept CONFLICT error and allows decline without leaving', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const guest = await guestContext.newPage();
    await seedUser(guest, BOB, ALICE, server.wsUrl);
    await guest.goto('/online');

    const createRoomButton = guest.getByRole('button', { name: 'Создать комнату' });
    await expect(createRoomButton).toBeEnabled();
    await createRoomButton.click();
    await expect(guest.getByText(BOB_ROOM_CODE)).toBeVisible();

    server.failNextAcceptWithConflict();
    server.pushInvite(ALICE.displayName, 0);

    const dialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Принять' }).click();

    // Error shown inline, invite stays PENDING, user is NOT navigated away from their own lobby/room.
    await expect(dialog.getByRole('alert')).toContainText(
      'У вас уже есть активная партия или комната. Завершите её, чтобы принять приглашение.',
    );
    await expect(guest).toHaveURL(/\/online$/);
    await expect(guest.getByText(BOB_ROOM_CODE)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Принять' })).toBeEnabled();

    // Declining the failed invite closes modal but keeps the user in their own room.
    await dialog.getByRole('button', { name: 'Отклонить' }).click();
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
    await expect(guest).toHaveURL(/\/online$/);
    await expect(guest.getByText(BOB_ROOM_CODE)).toBeVisible();
  } finally {
    await guestContext.close();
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
    await seedUser(guest, BOB, ALICE, server.wsUrl);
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
    await expect(guest.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
      'Приглашение от Первый Игрок отклонено',
    );

    const third = server.pushInvite('Третий Игрок', 20_000);
    await expect(firstDialog).toContainText('Приглашение 1 из 2');
    await expect(firstDialog).toContainText('Второй Игрок');

    // Cancel second invite from server side -> queue advances to third without user action
    server.pushStatus(second.id, 'CANCELLED');
    await expect(firstDialog).toContainText('Третий Игрок');
    await expect(firstDialog).not.toContainText('Приглашение 1 из');
    // Single unobtrusive banner updates to cancellation reason with initiator name.
    await expect(guest.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveCount(1);
    await expect(guest.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
      'Приглашение от Второй Игрок отменено',
    );

    // Expire third invite -> modal closes cleanly and reason banner stays non-blocking.
    server.pushStatus(third.id, 'EXPIRED');
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
    const expiredBanner = guest.locator('.incoming-battle-invite-notice');
    await expect(expiredBanner.getByRole('status')).toHaveText('Приглашение от Третий Игрок истекло');
    await expect(expiredBanner).toHaveCSS('pointer-events', 'none');
  } finally {
    await guestContext.close();
    await server.close();
  }
});

test('closes expired invite by local TTL timer before server push and shows unobtrusive reason', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const guest = await guestContext.newPage();
    await seedUser(guest, BOB, ALICE, server.wsUrl);
    await openHome(guest);

    // No invite:updated EXPIRED is emitted by the test server — only local expiry clock removes it from UI.
    server.pushInvite('Истекающий Друг', 0, 2500);

    const dialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Истекающий Друг');

    await expect(dialog).toHaveCount(0, { timeout: 6000 });
    await expect(guest.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
      'Приглашение от Истекающий Друг истекло',
    );
    await expect(guest.locator('.incoming-battle-invite-notice')).toHaveCSS('pointer-events', 'none');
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
    await seedUser(guest, BOB, ALICE, server.wsUrl);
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

test('supports keyboard-only flow: focus trap, aria names, Escape never accepts, live-region and focus restore', async ({
  browser,
}) => {
  const server = await startInviteServer();
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const guest = await guestContext.newPage();
    await seedUser(guest, BOB, ALICE, server.wsUrl);
    await openHome(guest);

    const trigger = guest.getByRole('button', { name: BOB.displayName, exact: true }).first();
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await expect(trigger).toBeFocused();

    server.pushInvite('Клавиатурный Мастер', 0);

    const dialog = guest.getByRole('dialog', { name: 'Приглашение в бой' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');

    const labelledBy = await dialog.getAttribute('aria-labelledby');
    const describedBy = await dialog.getAttribute('aria-describedby');
    expect(labelledBy).toBeTruthy();
    expect(describedBy).toBeTruthy();
    await expect(guest.locator(`[id="${labelledBy}"]`)).toHaveText('Приглашение в бой');
    await expect(guest.locator(`[id="${describedBy}"]`)).toContainText('Клавиатурный Мастер');

    const acceptButton = dialog.getByRole('button', { name: 'Принять' });
    const declineButton = dialog.getByRole('button', { name: 'Отклонить' });
    await expect(acceptButton).toBeFocused();

    await guest.keyboard.press('Tab');
    await expect(declineButton).toBeFocused();
    await guest.keyboard.press('Tab');
    await expect(acceptButton).toBeFocused();
    await guest.keyboard.press('Shift+Tab');
    await expect(declineButton).toBeFocused();

    // Escape never silently accepts or dismisses the invitation.
    await guest.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(guest).toHaveURL(/\/$/);
    await expect(guest.locator('.incoming-battle-invite-notice')).toHaveCount(0);

    // New queued invite while modal is open -> queue badge and aria-live announcement.
    server.pushInvite('Второй в Очередь', 10_000);
    await expect(dialog).toContainText('Приглашение 1 из 2');
    const liveRegion = guest.locator('p[aria-live="polite"]');
    await expect.poll(() => liveRegion.textContent()).toBe('Приглашение в бой от Клавиатурный Мастер. В очереди: 2.');

    // Activate Decline with keyboard Enter -> advances to next invite with focus kept inside dialog.
    await declineButton.focus();
    await guest.keyboard.press('Enter');
    await expect(dialog).toContainText('Второй в Очередь');
    await expect(dialog).not.toContainText('Приглашение 1 из');
    await expect.poll(() => dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    // Activate remaining Decline with Space -> modal closes and focus returns to page trigger.
    await declineButton.focus();
    await guest.keyboard.press('Space');
    await expect(guest.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect.poll(() => liveRegion.textContent()).toBe('');
  } finally {
    await guestContext.close();
    await server.close();
  }
});
