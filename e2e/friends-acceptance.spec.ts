import type { Browser, BrowserContext, Page } from '@playwright/test';
import type { RoomView } from '@seabattle/game-protocol';

import { expect, test } from '@playwright/test';
import { FRIENDS_EVENTS, INVITE_EVENTS, ROOM_EVENTS } from '@seabattle/game-protocol';

import type { AcceptanceUser, FriendsAcceptanceServerHandle, RawClientHandle } from './friendsAcceptanceServer';

import {
  ACCEPTANCE_USERS,
  createDefaultPlacementShips,
  seedAcceptanceContext,
  startFriendsAcceptanceServer,
} from './friendsAcceptanceServer';
import { openHome } from './helpers';

const WS_PORT = 3012;
const BASE_URL = 'http://127.0.0.1:4173';
const A = ACCEPTANCE_USERS.A;
const B = ACCEPTANCE_USERS.B;
const C = ACCEPTANCE_USERS.C;
const D = ACCEPTANCE_USERS.D;

let server: FriendsAcceptanceServerHandle;
const trackedContexts: BrowserContext[] = [];
const trackedRawClients: RawClientHandle[] = [];

function required<T>(value: T | undefined | null, label: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Expected value to be present: ${label}`);
  }
  return value;
}

function friendsRegion(page: Page) {
  return page.getByRole('region', { name: 'Список друзей' });
}

function friendRow(page: Page, displayName: string) {
  return friendsRegion(page).locator('li').filter({ hasText: displayName });
}

async function openFriendsPage(page: Page): Promise<void> {
  await page.goto('/profile?tab=friends');
  await expect(page.getByRole('tab', { name: /Друзья/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.profile-friends-content .friends-list').first()).toBeVisible();
}

async function openUserFriendsPage(browser: Browser, user: AcceptanceUser): Promise<Page> {
  const context = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(context);
  await seedAcceptanceContext(server, context, user);
  const page = await context.newPage();
  await openFriendsPage(page);
  return page;
}

async function connectRaw(user: AcceptanceUser): Promise<RawClientHandle> {
  const raw = await server.connectRawUser(user.id);
  trackedRawClients.push(raw);
  return raw;
}

async function fetchFriendsOverviewFromPage(
  page: Page,
  token: string,
): Promise<{
  friends: Array<{ userId: string; displayName: string; online: boolean }>;
  incoming: Array<{ sender: Record<string, unknown>; receiver: Record<string, unknown> }>;
  outgoing: Array<{ sender: Record<string, unknown>; receiver: Record<string, unknown> }>;
}> {
  const response = await page.evaluate(async (accessToken) => {
    const res = await fetch('http://localhost:3001/api/v1/friends', {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    });
    const body = (await res.json()) as { data: unknown };
    return { status: res.status, data: body.data };
  }, token);
  expect(response.status).toBe(200);
  return response.data as Awaited<ReturnType<typeof fetchFriendsOverviewFromPage>>;
}

async function sendFriendRequestViaModal(page: Page, targetName: string): Promise<void> {
  await page.getByRole('button', { name: 'Добавить друга', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Имя игрока (displayName)').fill(targetName);
  await dialog.getByRole('button', { name: 'Отправить заявку' }).click();
  await expect(dialog.locator('.ui-alert--success')).toContainText(`Заявка отправлена пользователю ${targetName}`);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
}

async function inviteFriendViaRow(page: Page, friendName: string): Promise<void> {
  const row = friendRow(page, friendName);
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Пригласить в бой' }).click();
  await expect(row).toContainText('Приглашение отправлено');
  await expect(row.getByRole('button', { name: 'Отменить' })).toBeEnabled();
}

test.beforeAll(async () => {
  server = await startFriendsAcceptanceServer({ port: WS_PORT, presenceGraceMs: 1500 });
});

test.beforeEach(() => {
  server.reset();
});

test.afterEach(async () => {
  for (const raw of trackedRawClients.splice(0)) {
    raw.close();
  }
  for (const context of trackedContexts.splice(0)) {
    await context.close();
  }
  server.reset();
});

test.afterAll(async () => {
  await server.close();
});

test('item 154: full two-context journey from friend request to shared online battle with non-friend isolation', async ({
  browser,
}) => {
  const ctxA = await browser.newContext({ baseURL: BASE_URL });
  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  const ctxC = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxA, ctxB, ctxC);
  await Promise.all([
    seedAcceptanceContext(server, ctxA, A),
    seedAcceptanceContext(server, ctxB, B),
    seedAcceptanceContext(server, ctxC, C),
  ]);

  const pageB = await ctxB.newPage();
  await openFriendsPage(pageB);
  await expect(pageB.getByText('У вас пока нет друзей')).toBeVisible();

  const pageC = await ctxC.newPage();
  await openHome(pageC);
  await expect.poll(() => server.getSocketCount(C.id)).toBe(1);

  const pageA = await ctxA.newPage();
  await openFriendsPage(pageA);

  await sendFriendRequestViaModal(pageA, B.displayName);
  await expect(
    pageA.getByRole('region', { name: 'Исходящие заявки' }).locator('li').filter({ hasText: B.displayName }),
  ).toContainText('Ожидает ответа');

  // B receives push-driven incoming request on friends tab without reload.
  const incomingB = pageB.getByRole('region', { name: 'Входящие заявки' });
  await expect(incomingB).toBeVisible();
  const incomingRowB = incomingB.locator('li').filter({ hasText: A.displayName });
  await expect(incomingRowB).toBeVisible();
  await incomingRowB.getByRole('button', { name: 'Принять' }).click();

  await expect(incomingB).toHaveCount(0);
  await expect(pageA.getByRole('region', { name: 'Исходящие заявки' })).toHaveCount(0);

  const rowBOnA = friendRow(pageA, B.displayName);
  const rowAOnB = friendRow(pageB, A.displayName);
  await expect(friendsRegion(pageA)).toBeVisible();
  await expect(friendsRegion(pageB)).toBeVisible();
  await expect(rowBOnA).toContainText('В сети');
  await expect(rowAOnB).toContainText('В сети');
  await expect(rowBOnA.locator('.friends-list__dot--online[aria-hidden="true"]')).toHaveCount(1);
  await expect(rowAOnB.locator('.friends-list__dot--online[aria-hidden="true"]')).toHaveCount(1);
  expect(server.areFriends(A.id, B.id)).toBe(true);

  // Move B to home route before invite to verify global modal across routes.
  await openHome(pageB);
  await inviteFriendViaRow(pageA, B.displayName);

  const roomCode = required(server.getActiveRoomForUser(A.id), 'host room after invite').roomCode;
  const inviteId = required(
    server.getInvites().find((invite) => invite.status === 'PENDING' && invite.invitee.userId === B.id),
    'pending invite from A to B',
  ).id;

  const inviteDialog = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(inviteDialog).toBeVisible();
  await expect(inviteDialog).toContainText(A.displayName);
  await expect(pageC.getByRole('dialog', { name: 'Приглашение в бой' })).toHaveCount(0);

  await inviteDialog.getByRole('button', { name: 'Принять' }).click();

  await expect(pageA).toHaveURL(/\/online$/);
  await expect(pageB).toHaveURL(/\/online$/);
  await expect(pageA.locator('.online-lobby-room')).toContainText(roomCode);
  await expect(pageB.locator('.online-lobby-room')).toContainText(roomCode);
  await expect(pageA.locator('.online-lobby-room')).toContainText(A.displayName);
  await expect(pageA.locator('.online-lobby-room')).toContainText(B.displayName);
  await expect(pageB.locator('.online-lobby-room')).toContainText(A.displayName);
  await expect(pageB.locator('.online-lobby-room')).toContainText(B.displayName);

  await pageA.getByRole('button', { name: 'Я готов' }).click();
  await pageB.getByRole('button', { name: 'Я готов' }).click();
  await expect(pageA.getByText('Оба игрока готовы.')).toBeVisible();
  await expect(pageB.getByText('Оба игрока готовы.')).toBeVisible();

  await expect(pageA.getByRole('button', { name: 'Начать игру' })).toBeEnabled();
  await pageA.getByRole('button', { name: 'Начать игру' }).click();
  await expect(pageA.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await expect(pageB.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();

  await pageA.getByRole('button', { name: 'Авторасстановка' }).click();
  await pageA.getByRole('button', { name: 'Готово' }).click();
  await expect(pageA.getByRole('heading', { name: 'Флот готов' })).toBeVisible();

  await pageB.getByRole('button', { name: 'Авторасстановка' }).click();
  await pageB.getByRole('button', { name: 'Готово' }).click();

  await expect(pageA.locator('.cell')).toHaveCount(200);
  await expect(pageB.locator('.cell')).toHaveCount(200);
  await expect(pageA.getByText('Ваше поле')).toBeVisible();
  await expect(pageB.getByText('Ваше поле')).toBeVisible();
  expect(server.getRoom(roomCode)?.status).toBe('IN_PROGRESS');
  expect(server.getInvite(inviteId)?.status).toBe('ACCEPTED');

  // Non-friend C received zero socket pushes and has an empty friends overview.
  expect(server.getDeliveredEvents(C.id)).toEqual([]);
  const overviewC = await fetchFriendsOverviewFromPage(pageC, C.token);
  expect(overviewC).toEqual({ friends: [], incoming: [], outgoing: [] });

  // Socket pushes never leak email or private fields.
  const socialEvents = server
    .getDeliveredEvents()
    .filter((event) => event.event.startsWith('friends:') || event.event.startsWith('invite:'));
  for (const event of socialEvents) {
    const serialized = JSON.stringify(event.payload);
    expect(serialized).not.toContain('@example.test');
    expect(serialized).not.toContain('"email"');
    expect(serialized).not.toContain('"presenceMode"');
  }
});

test('item 155: declining a friend request updates both tabs without creating friendship', async ({ browser }) => {
  const pageA = await openUserFriendsPage(browser, A);
  const pageC = await openUserFriendsPage(browser, C);

  await sendFriendRequestViaModal(pageA, C.displayName);
  const incomingC = pageC.getByRole('region', { name: 'Входящие заявки' });
  await expect(incomingC).toBeVisible();
  await incomingC.locator('li').filter({ hasText: A.displayName }).getByRole('button', { name: 'Отклонить' }).click();

  await expect(incomingC).toHaveCount(0);
  await expect(pageA.getByRole('region', { name: 'Исходящие заявки' })).toHaveCount(0);
  await expect(friendRow(pageA, C.displayName)).toHaveCount(0);
  await expect(friendRow(pageC, A.displayName)).toHaveCount(0);
  expect(server.areFriends(A.id, C.id)).toBe(false);

  const overviewA = await fetchFriendsOverviewFromPage(pageA, A.token);
  const overviewC = await fetchFriendsOverviewFromPage(pageC, C.token);
  expect(overviewA).toEqual({ friends: [], incoming: [], outgoing: [] });
  expect(overviewC).toEqual({ friends: [], incoming: [], outgoing: [] });
});

test('item 155: initiator cancel and invitee decline update row statuses and close global modal', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);
  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await openHome(pageB);

  // Part 1: initiator cancels via «Отменить» button.
  await inviteFriendViaRow(pageA, B.displayName);
  const dialog = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialog).toBeVisible();

  const rowBOnA = friendRow(pageA, B.displayName);
  await rowBOnA.getByRole('button', { name: 'Отменить' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(pageB.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
    `Приглашение от ${A.displayName} отменено`,
  );
  await expect(rowBOnA).toContainText('Приглашение отменено');
  await expect(rowBOnA.getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
  const cancelled = required(
    server.getInvites().find((invite) => invite.status === 'CANCELLED' && invite.invitee.userId === B.id),
    'cancelled invite',
  );
  expect(cancelled.version).toBe(1);

  // Part 2: invitee declines via modal «Отклонить» button.
  await inviteFriendViaRow(pageA, B.displayName);
  const dialogAgain = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialogAgain).toBeVisible();
  await dialogAgain.getByRole('button', { name: 'Отклонить' }).click();

  await expect(dialogAgain).toHaveCount(0);
  await expect(pageB.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
    `Приглашение от ${A.displayName} отклонено`,
  );
  await expect(rowBOnA).toContainText('Игрок отклонил приглашение');
  await expect(rowBOnA.getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
  expect(server.getInvite(cancelled.id)?.status).toBe('CANCELLED');
  expect(server.getInvites().some((invite) => invite.status === 'DECLINED' && invite.invitee.userId === B.id)).toBe(
    true,
  );
});

test('item 155: invite expires via real server TTL timer and notifies both users', async ({ browser }) => {
  server.setInviteTtlMs(3500);
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);
  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await openHome(pageB);

  await inviteFriendViaRow(pageA, B.displayName);
  const dialog = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialog).toBeVisible();

  // No manual status push: server-side TTL timer transitions PENDING -> EXPIRED.
  await expect(dialog).toHaveCount(0, { timeout: 8000 });
  await expect(pageB.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
    `Приглашение от ${A.displayName} истекло`,
  );
  await expect(pageB.locator('.incoming-battle-invite-notice')).toHaveCSS('pointer-events', 'none');

  const rowBOnA = friendRow(pageA, B.displayName);
  await expect(rowBOnA).toContainText('Приглашение истекло');
  await expect(rowBOnA.getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();

  const expired = server.getInvites().find((invite) => invite.invitee.userId === B.id);
  expect(expired?.status).toBe('EXPIRED');
  expect(expired?.version).toBe(1);
});

test('item 155: host leaving PENDING room via UI cancels invite and closes invitee modal', async ({ browser }) => {
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);
  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await openHome(pageB);

  await inviteFriendViaRow(pageA, B.displayName);
  const dialog = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialog).toBeVisible();
  const roomCode = required(server.getActiveRoomForUser(A.id), 'host PENDING room').roomCode;

  // SPA navigation preserves onlineLobbyStore.room so real «Покинуть комнату» button is shown.
  await pageA.locator('.layout-header__nav').getByRole('link', { name: 'Играть' }).click();
  await expect(pageA).toHaveURL(`${BASE_URL}/`);
  await pageA.getByRole('button', { name: /Онлайн/ }).click();
  await expect(pageA).toHaveURL(/\/online$/);
  await expect(pageA.locator('.online-lobby-room')).toContainText(roomCode);

  await pageA.getByRole('button', { name: 'Покинуть комнату' }).click();
  await expect(pageA).toHaveURL(`${BASE_URL}/`);

  await expect(dialog).toHaveCount(0);
  await expect(pageB.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
    `Приглашение от ${A.displayName} отменено`,
  );
  const invite = required(
    server.getInvites().find((item) => item.roomCode === roomCode),
    'invite for closed room',
  );
  expect(invite.status).toBe('CANCELLED');
  expect(server.getRoom(roomCode)).toBeUndefined();
});

test('item 155: unfriend via confirmation modal removes friend on both sides and cancels pending invite', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);
  const pageB = await openUserFriendsPage(browser, B);

  await inviteFriendViaRow(pageA, B.displayName);
  const inviteDialogB = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(inviteDialogB).toBeVisible();

  const rowBOnA = friendRow(pageA, B.displayName);
  await rowBOnA.getByRole('button', { name: 'Удалить' }).click();
  const removeDialog = pageA.getByRole('dialog', { name: 'Удалить друга?' });
  await expect(removeDialog).toBeVisible();
  await expect(removeDialog).toContainText(B.displayName);
  await removeDialog.getByRole('button', { name: 'Удалить', exact: true }).click();

  await expect(removeDialog).toHaveCount(0);
  await expect(pageA.getByText('У вас пока нет друзей')).toBeVisible();
  // Other side receives friends:friend:removed push and drops A without reload.
  await expect(pageB.getByText('У вас пока нет друзей')).toBeVisible();
  await expect(friendRow(pageB, A.displayName)).toHaveCount(0);
  await expect(inviteDialogB).toHaveCount(0);
  await expect(pageB.locator('.incoming-battle-invite-notice').getByRole('status')).toHaveText(
    `Приглашение от ${A.displayName} отменено`,
  );
  expect(server.areFriends(A.id, B.id)).toBe(false);
  const cancelled = required(
    server.getInvites().find((invite) => invite.status === 'CANCELLED'),
    'unfriend cancelled invite',
  );
  expect(cancelled.roomCode).toBeTruthy();
});

test('item 155: invite accept is invitee-only and repeated accept/decline/cancel are idempotent', async () => {
  server.makeFriends(A.id, B.id);
  const rawA = await connectRaw(A);
  const rawB = await connectRaw(B);
  const rawC = await connectRaw(C);

  const createdRoom = await rawA.emitAck<RoomView>(ROOM_EVENTS.CREATE, undefined);
  expect(createdRoom.success).toBe(true);
  const roomCode = createdRoom.success ? createdRoom.data.roomCode : '';

  const sent = await rawA.emitAck<{ invite: { id: string } }>(INVITE_EVENTS.SEND, { roomCode, inviteeId: B.id });
  expect(sent.success).toBe(true);
  const inviteId = sent.success ? sent.data.invite.id : '';
  await expect.poll(() => server.getDeliveredEvents(B.id).filter((e) => e.event === INVITE_EVENTS.NEW).length).toBe(1);

  // Non-invitee C and initiator A cannot accept, decline or cancel B's invite.
  const wrongAcceptByC = await rawC.emitAck(INVITE_EVENTS.ACCEPT, { inviteId });
  expect(wrongAcceptByC).toMatchObject({ success: false, code: 'NOT_FOUND' });
  const wrongAcceptByInitiator = await rawA.emitAck(INVITE_EVENTS.ACCEPT, { inviteId });
  expect(wrongAcceptByInitiator).toMatchObject({ success: false, code: 'NOT_FOUND' });
  const wrongDeclineByInitiator = await rawA.emitAck(INVITE_EVENTS.DECLINE, { inviteId });
  expect(wrongDeclineByInitiator).toMatchObject({ success: false, code: 'NOT_FOUND' });
  const wrongCancelByC = await rawC.emitAck(INVITE_EVENTS.CANCEL, { inviteId });
  expect(wrongCancelByC).toMatchObject({ success: false, code: 'NOT_FOUND' });
  expect(server.getInvite(inviteId)?.status).toBe('PENDING');
  expect(server.getInvite(inviteId)?.version).toBe(0);

  // First accept by real invitee B succeeds and pushes UPDATED once to each user.
  const accept1 = await rawB.emitAck<RoomView>(INVITE_EVENTS.ACCEPT, { inviteId });
  expect(accept1.success).toBe(true);
  if (accept1.success) {
    expect(accept1.data.roomCode).toBe(roomCode);
    expect(accept1.data.players).toHaveLength(2);
  }
  await expect
    .poll(
      () =>
        server
          .getDeliveredEvents()
          .filter((e) => e.event === INVITE_EVENTS.UPDATED && JSON.stringify(e.payload).includes(inviteId)).length,
    )
    .toBe(2);
  expect(server.getInvite(inviteId)?.version).toBe(1);

  // Replayed accept returns room without bumping version or re-sending invite:updated.
  const accept2 = await rawB.emitAck<RoomView>(INVITE_EVENTS.ACCEPT, { inviteId });
  expect(accept2.success).toBe(true);
  if (accept2.success) {
    expect(accept2.data.roomCode).toBe(roomCode);
    expect(accept2.data.players).toHaveLength(2);
  }
  expect(server.getInvite(inviteId)?.version).toBe(1);
  expect(
    server
      .getDeliveredEvents()
      .filter((e) => e.event === INVITE_EVENTS.UPDATED && JSON.stringify(e.payload).includes(inviteId)).length,
  ).toBe(2);
  expect(
    server
      .getDeliveredEvents(B.id)
      .filter((e) => e.event === INVITE_EVENTS.NEW && JSON.stringify(e.payload).includes(inviteId)).length,
  ).toBe(1);

  // Decline replay is also idempotent; accepting already-declined invite fails with INVITE_NOT_PENDING.
  const leave1 = await rawA.emitAck(ROOM_EVENTS.LEAVE, { roomCode });
  expect(leave1.success).toBe(true);
  const created2 = await rawA.emitAck<RoomView>(ROOM_EVENTS.CREATE, undefined);
  expect(created2.success).toBe(true);
  const roomCode2 = created2.success ? created2.data.roomCode : '';
  const sent2 = await rawA.emitAck<{ invite: { id: string } }>(INVITE_EVENTS.SEND, {
    roomCode: roomCode2,
    inviteeId: B.id,
  });
  expect(sent2.success).toBe(true);
  const invite2Id = sent2.success ? sent2.data.invite.id : '';

  const decline1 = await rawB.emitAck(INVITE_EVENTS.DECLINE, { inviteId: invite2Id });
  expect(decline1.success).toBe(true);
  const decline2 = await rawB.emitAck(INVITE_EVENTS.DECLINE, { inviteId: invite2Id });
  expect(decline2.success).toBe(true);
  expect(server.getInvite(invite2Id)?.version).toBe(1);
  const lateAccept = await rawB.emitAck(INVITE_EVENTS.ACCEPT, { inviteId: invite2Id });
  expect(lateAccept).toMatchObject({ success: false, code: 'INVITE_NOT_PENDING' });

  // Cancel replay returns CANCELLED without duplicate push.
  const sent3 = await rawA.emitAck<{ invite: { id: string } }>(INVITE_EVENTS.SEND, {
    roomCode: roomCode2,
    inviteeId: B.id,
  });
  expect(sent3.success).toBe(true);
  const invite3Id = sent3.success ? sent3.data.invite.id : '';
  const cancel1 = await rawA.emitAck(INVITE_EVENTS.CANCEL, { inviteId: invite3Id });
  const cancel2 = await rawA.emitAck(INVITE_EVENTS.CANCEL, { inviteId: invite3Id });
  expect(cancel1.success && cancel2.success).toBe(true);
  expect(server.getInvite(invite3Id)?.version).toBe(1);
  expect(
    server
      .getDeliveredEvents(B.id)
      .filter((e) => e.event === INVITE_EVENTS.UPDATED && JSON.stringify(e.payload).includes(invite3Id)).length,
  ).toBe(1);
});

test('item 156: two tabs stay online, reconnect within grace avoids offline flicker and last close goes offline after grace', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);

  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);

  const tab1 = await ctxB.newPage();
  await tab1.goto('/');
  await expect.poll(() => server.getSocketCount(B.id)).toBe(1);
  const rowBOnA = friendRow(pageA, B.displayName);
  await expect(rowBOnA).toContainText('В сети');

  const countOfflinePushesForB = () =>
    server
      .getDeliveredEvents(A.id)
      .filter(
        (event) =>
          event.event === FRIENDS_EVENTS.PRESENCE_UPDATED &&
          (event.payload as { userId?: string; online?: boolean }).userId === B.id &&
          (event.payload as { online?: boolean }).online === false,
      ).length;

  // Second tab keeps B online after first/second closes; grace also protects brief gaps.
  const tab2 = await ctxB.newPage();
  await tab2.goto('/');
  await expect.poll(() => server.getSocketCount(B.id)).toBe(2);
  server.clearDeliveredEvents();
  await tab2.close();
  await expect.poll(() => server.getSocketCount(B.id)).toBe(1);
  await pageA.waitForTimeout(1700);
  await expect(rowBOnA).toContainText('В сети');
  expect(countOfflinePushesForB()).toBe(0);

  // Last tab disconnects, new tab connects well within 1.5s grace -> no offline push ever delivered.
  await tab1.close();
  await expect.poll(() => server.getSocketCount(B.id)).toBe(0);
  const tabReconnected = await ctxB.newPage();
  await tabReconnected.goto('/');
  await expect.poll(() => server.getSocketCount(B.id)).toBe(1);
  await pageA.waitForTimeout(1800);
  await expect(rowBOnA).toContainText('В сети');
  expect(countOfflinePushesForB()).toBe(0);

  // Final disconnect keeps online during grace (DOM and HTTP), then goes offline after grace.
  server.clearDeliveredEvents();
  await tabReconnected.close();
  await expect.poll(() => server.getSocketCount(B.id)).toBe(0);
  await pageA.waitForTimeout(250);
  await expect(rowBOnA).toContainText('В сети');
  const overviewDuringGrace = await fetchFriendsOverviewFromPage(pageA, A.token);
  expect(overviewDuringGrace.friends[0]?.online).toBe(true);
  expect(countOfflinePushesForB()).toBe(0);

  await expect(rowBOnA).toContainText('Не в сети', { timeout: 6000 });
  expect(countOfflinePushesForB()).toBe(1);
  await expect.poll(async () => (await fetchFriendsOverviewFromPage(pageA, A.token)).friends[0]?.online).toBe(false);
});

test('item 156: logout in one tab logs out sibling tab via storage sync and disconnects both sockets', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);

  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);

  const tab1 = await ctxB.newPage();
  const tab2 = await ctxB.newPage();
  await Promise.all([tab1.goto('/profile?tab=friends'), tab2.goto('/profile?tab=friends')]);
  await expect.poll(() => server.getSocketCount(B.id)).toBe(2);
  const rowBOnA = friendRow(pageA, B.displayName);
  await expect(rowBOnA).toContainText('В сети');

  await tab1.locator('.profile-screen__actions').getByRole('button', { name: 'Выйти', exact: true }).click();

  await expect(tab1).toHaveURL(/\/login$/);
  await expect(tab2).toHaveURL(/\/login$/);
  await expect.poll(() => tab2.evaluate(() => window.localStorage.getItem('seabattle.auth.tokens'))).toBeNull();
  await expect.poll(() => server.getSocketCount(B.id), { timeout: 5000 }).toBe(0);
  await expect(rowBOnA).toContainText('Не в сети', { timeout: 6000 });
});

test('item 156: manual INVISIBLE hides presence without disconnecting, blocks invites and persists across F5 and tabs', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const pageA = await openUserFriendsPage(browser, A);

  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);

  const tab1 = await ctxB.newPage();
  const tab2 = await ctxB.newPage();
  await Promise.all([tab1.goto('/profile?tab=friends'), tab2.goto('/profile?tab=friends')]);
  await expect.poll(() => server.getSocketCount(B.id)).toBe(2);

  const switch1 = tab1.getByRole('switch', { name: 'Отображаться офлайн' });
  const switch2 = tab2.getByRole('switch', { name: 'Отображаться офлайн' });
  await expect(switch1).toHaveAttribute('aria-checked', 'false');
  await expect(switch2).toHaveAttribute('aria-checked', 'false');

  const rowBOnA = friendRow(pageA, B.displayName);
  await expect(rowBOnA).toContainText('В сети');

  await switch1.click();
  await expect(switch1).toHaveAttribute('aria-checked', 'true');
  await expect(switch2).toHaveAttribute('aria-checked', 'true');
  await expect(rowBOnA).toContainText('Не в сети');
  await expect(rowBOnA.getByRole('button', { name: 'Пригласить в бой' })).toBeDisabled();
  await expect(tab1.getByText('Друзья видят вас офлайн, но соединение и игра продолжаются.')).toBeVisible();
  expect(server.getSocketCount(B.id)).toBe(2);
  expect(server.getUser(B.id).presenceMode).toBe('INVISIBLE');

  // Even raw protocol invite from friend A to INVISIBLE B is rejected by server.
  const rawA = await connectRaw(A);
  const roomAck = await rawA.emitAck<RoomView>(ROOM_EVENTS.CREATE, undefined);
  expect(roomAck.success).toBe(true);
  const inviteAck = await rawA.emitAck(INVITE_EVENTS.SEND, {
    roomCode: roomAck.success ? roomAck.data.roomCode : '',
    inviteeId: B.id,
  });
  expect(inviteAck).toMatchObject({ success: false, code: 'FRIEND_OFFLINE' });
  expect(server.getDeliveredEvents(B.id).filter((e) => e.event === INVITE_EVENTS.NEW)).toHaveLength(0);

  // F5 reload with cleared localStorage override still restores server persisted INVISIBLE mode.
  await tab1.evaluate((key) => window.localStorage.removeItem(key), `seabattle.presence-mode.${B.id}`);
  await tab1.reload();
  await expect(tab1.getByRole('tab', { name: /Друзья/ })).toHaveAttribute('aria-selected', 'true');
  const switchAfterReload = tab1.getByRole('switch', { name: 'Отображаться офлайн' });
  await expect(switchAfterReload).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => server.getSocketCount(B.id)).toBe(2);
  expect(server.getSocketCount(B.id)).toBe(2);

  // Switching back to AUTO restores real online visibility and friend UI invite button.
  await switchAfterReload.click();
  await expect(switchAfterReload).toHaveAttribute('aria-checked', 'false');
  await expect(switch2).toHaveAttribute('aria-checked', 'false');
  await expect(rowBOnA).toContainText('В сети');
  await expect(rowBOnA.getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
  expect(server.getUser(B.id).presenceMode).toBe('AUTO');
  expect(server.getSocketCount(B.id)).toBe(2);
});

test('item 157: accepting invite while in IN_PROGRESS battle returns CONFLICT and never damages current game', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const rawD = await connectRaw(D);

  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await pageB.goto('/online');

  const createButton = pageB.getByRole('button', { name: 'Создать комнату' });
  await expect(createButton).toBeEnabled();
  await createButton.click();
  await expect.poll(() => server.getActiveRoomForUser(B.id)?.roomCode).toBeTruthy();
  const bRoomCode = required(server.getActiveRoomForUser(B.id), 'B own PENDING room').roomCode;

  const joinAck = await rawD.emitAck<RoomView>(ROOM_EVENTS.JOIN, { roomCode: bRoomCode });
  expect(joinAck.success).toBe(true);
  await pageB.getByRole('button', { name: 'Я готов' }).click();
  await rawD.emitAck(ROOM_EVENTS.READY, { roomCode: bRoomCode, ready: true });

  const startButton = pageB.getByRole('button', { name: 'Начать игру' });
  await expect(startButton).toBeEnabled();
  await startButton.click();
  await expect(pageB.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();

  await rawD.emitAck(ROOM_EVENTS.PLACEMENT, { roomCode: bRoomCode, ships: createDefaultPlacementShips() });
  await pageB.getByRole('button', { name: 'Авторасстановка' }).click();
  await pageB.getByRole('button', { name: 'Готово' }).click();

  await expect(pageB.locator('.cell')).toHaveCount(200);
  await expect(pageB.getByText('Ваше поле')).toBeVisible();
  await expect(pageB.getByText('Ваш ход')).toBeVisible();

  const roomBefore = required(server.getRoom(bRoomCode), 'B IN_PROGRESS room before invite');
  expect(roomBefore.status).toBe('IN_PROGRESS');
  expect(roomBefore.players.map((p) => p.id)).toEqual([B.id, D.id]);

  // Real invite from friend A's UI reaches B's battle screen through global modal.
  const pageA = await openUserFriendsPage(browser, A);
  await expect(friendRow(pageA, B.displayName)).toContainText('В сети');
  await inviteFriendViaRow(pageA, B.displayName);

  const dialog = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(A.displayName);
  const invite = required(
    server.getInvites().find((item) => item.invitee.userId === B.id && item.status === 'PENDING'),
    'incoming invite to B in battle',
  );

  await dialog.getByRole('button', { name: 'Принять' }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'У вас уже есть активная партия или комната. Завершите её, чтобы принять приглашение.',
  );
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Принять' })).toBeEnabled();
  await expect(pageB).toHaveURL(/\/online$/);
  await expect(pageB.locator('.cell')).toHaveCount(200);

  const roomAfterFailedAccept = required(server.getRoom(bRoomCode), 'B room after failed accept');
  expect(roomAfterFailedAccept.status).toBe('IN_PROGRESS');
  expect(roomAfterFailedAccept.players.map((p) => p.id)).toEqual([B.id, D.id]);
  expect(server.getActiveRoomForUser(A.id)?.players).toHaveLength(1);
  expect(server.getInvite(invite.id)?.status).toBe('PENDING');

  // Decline closes modal and leaves B in own battle; battle is still interactive (shot lands as miss).
  await dialog.getByRole('button', { name: 'Отклонить' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(pageB).toHaveURL(/\/online$/);
  await expect(pageB.locator('.cell')).toHaveCount(200);
  expect(server.getInvite(invite.id)?.status).toBe('DECLINED');

  const targetCell = pageB.locator('.board-pair section').nth(1).locator('.cell').first();
  await targetCell.click();
  await expect(targetCell).toHaveClass(/miss/);
});

test('item 158: non-friend receives no presence/invite events, cannot invite non-friend and no emails leak', async () => {
  server.makeFriends(A.id, B.id);
  const rawA = await connectRaw(A);
  const rawB = await connectRaw(B);
  const rawC = await connectRaw(C);

  const createdC = await rawC.emitAck<RoomView>(ROOM_EVENTS.CREATE, undefined);
  expect(createdC.success).toBe(true);
  const roomCodeC = createdC.success ? createdC.data.roomCode : '';

  // C is not friends with B -> server rejects invite send and B receives no invite:new from C.
  const nonFriendInvite = await rawC.emitAck(INVITE_EVENTS.SEND, { roomCode: roomCodeC, inviteeId: B.id });
  expect(nonFriendInvite).toMatchObject({ success: false, code: 'NOT_FRIENDS' });
  expect(server.getInvites()).toHaveLength(0);

  // A invites B (legitimate pair): C must get zero friends:* and zero invite:* pushes (and no room/game pushes).
  const createdA = await rawA.emitAck<RoomView>(ROOM_EVENTS.CREATE, undefined);
  expect(createdA.success).toBe(true);
  const roomCodeA = createdA.success ? createdA.data.roomCode : '';
  const sentAB = await rawA.emitAck(INVITE_EVENTS.SEND, { roomCode: roomCodeA, inviteeId: B.id });
  expect(sentAB.success).toBe(true);

  const cEvents = server.getDeliveredEvents(C.id);
  expect(cEvents.filter((e) => e.event.startsWith('friends:') || e.event.startsWith('invite:'))).toEqual([]);
  expect(cEvents.every((e) => e.event === ROOM_EVENTS.STATE)).toBe(true);

  // A presence change while C watches also never leaks to C.
  rawB.client.disconnect();
  await new Promise((resolve) => setTimeout(resolve, 1800));
  expect(server.getDeliveredEvents(C.id).filter((e) => e.event.startsWith('friends:'))).toEqual([]);

  // Strict Zod user refs only contain userId/displayName (no email, token, presenceMode).
  const aReceivedInviteEvents = server
    .getDeliveredEvents(A.id)
    .concat(server.getDeliveredEvents(B.id))
    .filter((e) => e.event.startsWith('invite:') || e.event.startsWith('friends:'));
  for (const event of aReceivedInviteEvents) {
    const raw = JSON.stringify(event.payload);
    expect(raw).not.toContain(A.email);
    expect(raw).not.toContain(B.email);
    expect(raw).not.toContain(C.email);
    expect(raw).not.toContain('"email"');
    expect(raw).not.toContain('"token"');
    expect(raw).not.toContain('"presenceMode"');
  }
});

test('item 158: HTTP friend-request and socket invite-send rate limits work per account', async ({ browser }) => {
  const pageA = await openUserFriendsPage(browser, A);
  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await openHome(pageB);
  await expect.poll(() => server.getSocketCount(B.id)).toBe(1);

  // 1. HTTP POST /friends/requests rate limit (10 per minute per account, mirrors server friends.routes.ts).
  await pageA.getByRole('button', { name: 'Добавить друга', exact: true }).click();
  const dialog = pageA.getByRole('dialog', { name: 'Добавить друга' });
  const input = dialog.getByLabel('Имя игрока (displayName)');
  const submit = dialog.getByRole('button', { name: 'Отправить заявку' });

  for (let attempt = 0; attempt < 10; attempt += 1) {
    await input.fill(B.displayName);
    await submit.click();
    await expect(dialog.locator('.ui-alert--success')).toContainText('Заявка');
    await expect(dialog.locator('form')).not.toHaveAttribute('aria-busy', 'true');
  }

  // B got only one REQUEST_NEW push despite 10 sends (idempotent repeats do not spam).
  expect(server.getDeliveredEvents(B.id).filter((e) => e.event === FRIENDS_EVENTS.REQUEST_NEW)).toHaveLength(1);

  await input.fill(B.displayName);
  await submit.click();
  await expect(dialog.getByRole('alert')).toHaveText('Слишком много действий. Попробуйте позже.');
  await pageA.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  // Another account B from same IP is NOT affected by A's HTTP bucket.
  const statusForB = await pageB.evaluate(async (bToken) => {
    const res = await fetch('http://localhost:3001/api/v1/friends/requests', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ displayName: 'Штурман_Вера' }),
    });
    return res.status;
  }, B.token);
  expect(statusForB).toBe(201);

  // 2. Socket invite:send account rate limit (10 sends/window/user incl. idempotent calls).
  server.makeFriends(A.id, C.id);
  const rawA = await connectRaw(A);
  const rawC = await connectRaw(C);
  const created = await rawA.emitAck<RoomView>(ROOM_EVENTS.CREATE, undefined);
  expect(created.success).toBe(true);
  const roomCode = created.success ? created.data.roomCode : '';

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const ack = await rawA.emitAck<{ invite: { id: string } }>(INVITE_EVENTS.SEND, { roomCode, inviteeId: C.id });
    expect(ack.success).toBe(true);
  }
  const limited = await rawA.emitAck(INVITE_EVENTS.SEND, { roomCode, inviteeId: C.id });
  expect(limited).toMatchObject({ success: false, code: 'RATE_LIMITED' });
  expect(server.getDeliveredEvents(C.id).filter((e) => e.event === INVITE_EVENTS.NEW)).toHaveLength(1);
  await rawC.close();
});
