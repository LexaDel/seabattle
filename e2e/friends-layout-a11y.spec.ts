import type { Browser, BrowserContext, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { INVITE_EVENTS } from '@seabattle/game-protocol';

import type { AcceptanceUser, FriendsAcceptanceServerHandle, RawClientHandle } from './friendsAcceptanceServer';

import { ACCEPTANCE_USERS, seedAcceptanceContext, startFriendsAcceptanceServer } from './friendsAcceptanceServer';
import { openHome } from './helpers';

const WS_PORT = 3013;
const BASE_URL = 'http://127.0.0.1:4173';
const A = ACCEPTANCE_USERS.A;
const B = ACCEPTANCE_USERS.B;
const C_USER = ACCEPTANCE_USERS.C;
const D_USER = ACCEPTANCE_USERS.D;

let server: FriendsAcceptanceServerHandle;
const trackedContexts: BrowserContext[] = [];
const trackedRawClients: RawClientHandle[] = [];

function required<T>(value: T | undefined | null, label: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Expected value to be present: ${label}`);
  }
  return value;
}

function makeLongName(prefix: string, index: number): string {
  const core = `${prefix}${String(index).padStart(3, '0')}`;
  return `${core}${'ДлинноеБезПробелов0123456789'.repeat(3)}`.slice(0, 30);
}

function friendsRegion(page: Page) {
  return page.getByRole('region', { name: 'Список друзей' });
}

function friendRow(page: Page, displayName: string) {
  return friendsRegion(page).locator('li').filter({ hasText: displayName });
}

function seedLargeOverview(targetId: string, friendsCount: number, incomingCount: number, outgoingCount: number): void {
  for (let index = 0; index < friendsCount; index += 1) {
    const friendId = `layout-friend-${targetId}-${index}`;
    server.addUser({
      id: friendId,
      displayName: makeLongName('VeryLongPlayerName', index),
      online: index % 2 === 0,
    });
    server.makeFriends(targetId, friendId);
  }
  for (let index = 0; index < incomingCount; index += 1) {
    const senderId = `layout-in-${targetId}-${index}`;
    server.addUser({ id: senderId, displayName: makeLongName('ВходящийИгрокСДлиннымИменем', index) });
    server.seedFriendRequest(senderId, targetId);
  }
  for (let index = 0; index < outgoingCount; index += 1) {
    const receiverId = `layout-out-${targetId}-${index}`;
    server.addUser({ id: receiverId, displayName: makeLongName('OutgoingPlayerVeryLongName', index) });
    server.seedFriendRequest(targetId, receiverId);
  }
}

async function seedPageForUser(
  browser: Browser,
  user: AcceptanceUser,
  options: { theme?: 'light' | 'dark'; viewport?: { width: number; height: number } } = {},
): Promise<Page> {
  const context = await browser.newContext({ baseURL: BASE_URL, viewport: options.viewport });
  trackedContexts.push(context);
  await seedAcceptanceContext(server, context, user, options.theme !== undefined ? { theme: options.theme } : {});
  return context.newPage();
}

async function assertNoHorizontalOverflow(page: Page, expectedWidth: number): Promise<void> {
  const metrics = await page.evaluate(() => {
    const content = document.querySelector('.profile-friends-content');
    const contentRect = content?.getBoundingClientRect();
    const overflowingButtons = Array.from(content?.querySelectorAll('button') ?? []).filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && (rect.left < -1 || rect.right > window.innerWidth + 1);
    }).length;
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      contentLeft: contentRect?.left ?? 0,
      contentRight: contentRect?.right ?? 0,
      overflowingButtons,
    };
  });

  expect(metrics.docScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.contentLeft).toBeGreaterThanOrEqual(-1);
  expect(metrics.contentRight).toBeLessThanOrEqual(expectedWidth + 1);
  expect(metrics.overflowingButtons).toBe(0);
}

function parseMaxDurationMs(value: string): number {
  return value
    .split(',')
    .map((part) => part.trim())
    .map((part) => {
      if (part.endsWith('ms')) {
        return Number.parseFloat(part);
      }
      if (part.endsWith('s')) {
        return Number.parseFloat(part) * 1000;
      }
      return 0;
    })
    .reduce((max, current) => Math.max(max, Number.isNaN(current) ? 0 : current), 0);
}

async function isContainerInert(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.getElementById('container');
    return root !== null && root.inert;
  });
}

test.beforeAll(async () => {
  server = await startFriendsAcceptanceServer({ port: WS_PORT, inviteTtlMs: 120_000 });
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

test('item 159: responsive widths 1440/1280/1024/768/360/320px have no horizontal scroll with long names and large lists', async ({
  browser,
}) => {
  seedLargeOverview(A.id, 40, 15, 15);
  const page = await seedPageForUser(browser, A, { viewport: { width: 1440, height: 900 } });

  // Also stress an outgoing battle invite timer row.
  const onlineFriendId = server.getFriendIds(A.id).find((id) => id.endsWith('-0'));
  const friendId = required(onlineFriendId, 'first layout friend id');
  const room = server.createRoomForUser(A.id);
  expect(room.success).toBe(true);
  if (room.success) {
    const inviteAck = server.sendInviteForUser(A.id, room.data.roomCode, friendId);
    expect(inviteAck.success).toBe(true);
  }

  await page.goto('/profile?tab=friends');
  await expect(friendsRegion(page)).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Отображаться офлайн' })).toBeVisible();

  for (const width of [1440, 1280, 1024, 768, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(friendsRegion(page).locator('li')).toHaveCount(40);
    await expect(page.getByRole('region', { name: 'Входящие заявки' }).locator('li')).toHaveCount(15);
    await expect(page.getByRole('region', { name: 'Исходящие заявки' }).locator('li')).toHaveCount(15);
    await expect(friendsRegion(page).locator('.friends-list__dot[aria-hidden="true"]')).toHaveCount(40);
    await assertNoHorizontalOverflow(page, width);
  }

  // Exact 768 breakpoint keeps switch and invite button inside viewport.
  await expect(page.getByRole('switch', { name: 'Отображаться офлайн' })).toBeInViewport();
});

test('item 159: browser zoom 200% fits friends and modals in viewport with working controls', async ({ browser }) => {
  seedLargeOverview(A.id, 6, 3, 3);
  const page = await seedPageForUser(browser, A, { viewport: { width: 1280, height: 800 } });
  await page.goto('/profile?tab=friends');
  await expect(friendsRegion(page)).toBeVisible();

  const context = page.context();
  const cdp = await context.newCDPSession(page);

  // 1280px physical at 200% zoom = 640 CSS px layout viewport.
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 640,
    height: 400,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(641);
  await assertNoHorizontalOverflow(page, 641);

  const addTrigger = page.getByRole('button', { name: 'Добавить друга', exact: true });
  await expect(addTrigger).toBeVisible();
  await addTrigger.click();
  const addDialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(addDialog).toBeVisible();

  const addBox = await addDialog.boundingBox();
  const innerWidth = await page.evaluate(() => window.innerWidth);
  expect(addBox).not.toBeNull();
  if (addBox !== null) {
    expect(addBox.x).toBeGreaterThanOrEqual(0);
    expect(addBox.x + addBox.width).toBeLessThanOrEqual(innerWidth + 1);
  }

  await addDialog.getByLabel('Имя игрока (displayName)').fill(B.displayName);
  await addDialog.getByRole('button', { name: 'Отправить заявку' }).click();
  await expect(addDialog.locator('.ui-alert--success')).toContainText('Заявка отправлена пользователю');
  await page.keyboard.press('Escape');
  await expect(addDialog).toHaveCount(0);

  // Incoming invite modal also fits horizontally at 200% zoom and its buttons work.
  const inviterId = required(server.getFriendIds(A.id)[0], 'first friend to act as inviter');
  const room = server.createRoomForUser(inviterId);
  expect(room.success).toBe(true);
  if (room.success) {
    const sent = server.sendInviteForUser(inviterId, room.data.roomCode, A.id);
    expect(sent.success).toBe(true);
  }
  const inviteDialog = page.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(inviteDialog).toBeVisible();

  const inviteBox = await inviteDialog.boundingBox();
  expect(inviteBox).not.toBeNull();
  if (inviteBox !== null) {
    expect(inviteBox.x).toBeGreaterThanOrEqual(0);
    expect(inviteBox.x + inviteBox.width).toBeLessThanOrEqual(innerWidth + 1);
  }
  await inviteDialog.getByRole('button', { name: 'Отклонить' }).click();
  await expect(inviteDialog).toHaveCount(0);

  // 1440px physical at 200% = 720 CSS px.
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 720,
    height: 450,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await assertNoHorizontalOverflow(page, 721);
});

test('item 160: both light and dark themes keep textual statuses readable and layout contained', async ({
  browser,
}) => {
  seedLargeOverview(A.id, 4, 0, 0);

  const lightPage = await seedPageForUser(browser, A, { theme: 'light' });
  await lightPage.goto('/profile?tab=friends');
  await expect(friendsRegion(lightPage)).toBeVisible();

  const darkPage = await seedPageForUser(browser, A, { theme: 'dark' });
  await darkPage.goto('/profile?tab=friends');
  await expect(friendsRegion(darkPage)).toBeVisible();

  const colors: Record<string, { bg: string; panelBg: string }> = {};
  for (const [theme, page] of [
    ['light', lightPage],
    ['dark', darkPage],
  ] as const) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByText('В сети', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Не в сети', { exact: true }).first()).toBeVisible();
    colors[theme] = await page.evaluate(() => ({
      bg: window.getComputedStyle(document.body).backgroundColor,
      panelBg: window.getComputedStyle(document.querySelector('.ui-panel') as Element).backgroundColor,
    }));
    await assertNoHorizontalOverflow(page, 1280);
  }

  expect(colors.light.bg).not.toBe(colors.dark.bg);
  expect(colors.light.panelBg).not.toBe(colors.dark.panelBg);
});

test('item 160: prefers-reduced-motion minimizes animation/transition durations and keeps modal flow working', async ({
  browser,
}) => {
  const page = await seedPageForUser(browser, A);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/profile?tab=friends');
  await expect(page.getByRole('switch', { name: 'Отображаться офлайн' })).toBeVisible();

  await expect
    .poll(() => page.evaluate(() => window.getComputedStyle(document.documentElement).scrollBehavior))
    .toBe('auto');

  await page.getByRole('button', { name: 'Добавить друга', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(dialog).toBeVisible();

  const durations = await page.evaluate(() => {
    const results: Array<{ selector: string; transition: string; animation: string } | null> = [];
    for (const selector of ['.ui-switch', '.ui-button', '.ui-panel']) {
      const el = document.querySelector(selector);
      if (el === null) {
        results.push(null);
      } else {
        const style = window.getComputedStyle(el);
        results.push({ selector, transition: style.transitionDuration, animation: style.animationDuration });
      }
    }
    return results;
  });

  expect(durations[0]).not.toBeNull();
  expect(durations[1]).not.toBeNull();
  for (const entry of durations) {
    if (entry === null) {
      continue;
    }
    expect(parseMaxDurationMs(entry.transition)).toBeLessThanOrEqual(0.01);
    expect(parseMaxDurationMs(entry.animation)).toBeLessThanOrEqual(0.01);
  }

  await dialog.getByLabel('Имя игрока (displayName)').fill(B.displayName);
  await dialog.getByRole('button', { name: 'Отправить заявку' }).click();
  await expect(dialog.locator('.ui-alert--success')).toContainText('Заявка отправлена пользователю');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await isContainerInert(page)).toBe(false);
});

test('item 160: Tab order, focus-visible, modal traps/inert/Escape/focus restore and textual statuses pass in Chromium', async ({
  browser,
}) => {
  const f1 = { id: 'tab-friend-1', displayName: 'Альфа_Онлайн' };
  const f2 = { id: 'tab-friend-2', displayName: 'Бета_Онлайн' };
  const f3 = { id: 'tab-friend-3', displayName: 'Гамма_Офлайн' };
  server.addUser({ ...f1, online: true });
  server.addUser({ ...f2, online: true });
  server.addUser({ ...f3, online: false });
  server.makeFriends(A.id, f1.id);
  server.makeFriends(A.id, f2.id);
  server.makeFriends(A.id, f3.id);
  server.seedFriendRequest(B.id, A.id);

  const page = await seedPageForUser(browser, A);
  await page.goto('/profile?tab=friends');
  await expect(friendsRegion(page)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Входящие заявки' })).toBeVisible();

  // Textual statuses and aria-hidden dots (status never conveyed by color alone).
  await expect(friendRow(page, f1.displayName)).toContainText('В сети');
  await expect(friendRow(page, f3.displayName)).toContainText('Не в сети');
  await expect(friendRow(page, f1.displayName).locator('.friends-list__dot')).toHaveAttribute('aria-hidden', 'true');
  await expect(friendRow(page, f3.displayName).locator('.friends-list__dot')).toHaveAttribute('aria-hidden', 'true');

  const readFocused = () =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (el === null) {
        return { label: '', outlineStyle: '', outlineWidth: '' };
      }
      const style = window.getComputedStyle(el);
      return {
        label: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim(),
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });

  await page.getByRole('switch', { name: 'Отображаться офлайн' }).focus();
  await expect(page.getByRole('switch', { name: 'Отображаться офлайн' })).toBeFocused();

  const sequence: string[] = [];
  for (let step = 0; step < 9; step += 1) {
    await page.keyboard.press('Tab');
    const focused = await readFocused();
    sequence.push(focused.label);
    // Keyboard Tab triggers :focus-visible outline on focused control.
    expect(focused.outlineStyle).toBe('solid');
    expect(Number.parseFloat(focused.outlineWidth)).toBeGreaterThanOrEqual(2);
  }

  // Note: F3 offline invite button is disabled and skipped by native Tab sequence.
  expect(sequence).toEqual([
    'Добавить друга',
    'Принять',
    'Отклонить',
    'Пригласить в бой',
    'Удалить',
    'Пригласить в бой',
    'Удалить',
    'Удалить',
    'Выйти',
  ]);

  // AddFriendModal: aria-modal, inert app container, focus trap, Escape closes, inert released, focus restored.
  const addTrigger = page.getByRole('button', { name: 'Добавить друга', exact: true });
  await addTrigger.focus();
  await addTrigger.press('Enter');
  const addDialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(addDialog).toBeVisible();
  await expect(addDialog).toHaveAttribute('aria-modal', 'true');
  expect(await isContainerInert(page)).toBe(true);
  await expect(addDialog.getByLabel('Имя игрока (displayName)')).toBeFocused();

  const seenInsideAdd: string[] = [];
  for (let index = 0; index < 10; index += 1) {
    await page.keyboard.press('Tab');
    const inside = await addDialog.evaluate((el) => el.contains(document.activeElement));
    expect(inside).toBe(true);
    const tag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    seenInsideAdd.push(tag);
  }
  expect(new Set(seenInsideAdd).size).toBeGreaterThanOrEqual(2);

  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await addDialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(addDialog).toHaveCount(0);
  expect(await isContainerInert(page)).toBe(false);
  await expect(addTrigger).toBeFocused();

  // RemoveFriendModal: focus lands on safe «Отмена», trap works, Escape cancels without deleting and restores focus.
  const removeTrigger = friendRow(page, f1.displayName).getByRole('button', { name: 'Удалить' });
  await removeTrigger.focus();
  await removeTrigger.press('Enter');
  const removeDialog = page.getByRole('dialog', { name: 'Удалить друга?' });
  await expect(removeDialog).toBeVisible();
  await expect(removeDialog).toHaveAttribute('aria-modal', 'true');
  expect(await isContainerInert(page)).toBe(true);
  await expect(removeDialog.getByRole('button', { name: 'Отмена' })).toBeFocused();

  for (let index = 0; index < 8; index += 1) {
    await page.keyboard.press('Tab');
    expect(await removeDialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(removeDialog).toHaveCount(0);
  expect(await isContainerInert(page)).toBe(false);
  await expect(removeTrigger).toBeFocused();
  await expect(friendRow(page, f1.displayName)).toBeVisible();
});

test('item 161: profile deep links, ?tab=friends URL sync and F5 reload work; guest deep link redirects to login', async ({
  browser,
}) => {
  seedLargeOverview(A.id, 3, 0, 0);
  const page = await seedPageForUser(browser, A);

  await page.goto('/profile?tab=friends');
  await expect(page.getByRole('tab', { name: 'Друзья', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(friendsRegion(page)).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/profile\?tab=friends$/);
  await expect(page.getByRole('tab', { name: 'Друзья', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('switch', { name: 'Отображаться офлайн' })).toBeVisible();

  await page.getByRole('tab', { name: 'Статистика', exact: true }).click();
  await expect(page).toHaveURL(`${BASE_URL}/profile`);
  await expect(page.getByRole('tab', { name: 'Статистика', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(page).toHaveURL(`${BASE_URL}/profile`);
  await expect(page.getByRole('tab', { name: 'Статистика', exact: true })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('tab', { name: 'Друзья', exact: true }).click();
  await expect(page).toHaveURL(`${BASE_URL}/profile?tab=friends`);
  await page.goto(`${BASE_URL}/profile`);
  await expect(page.getByRole('tab', { name: 'Статистика', exact: true })).toHaveAttribute('aria-selected', 'true');

  // Authenticated /online deep link loads lobby.
  await page.goto(`${BASE_URL}/online`);
  await expect(page).toHaveURL(/\/online$/);
  await expect(page.getByRole('button', { name: 'Создать комнату' })).toBeEnabled();

  // Unauthenticated guest opening protected deep link is redirected to /login and sees no friends UI.
  const guestContext = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(guestContext);
  await server.routeHttp(guestContext);
  const guestPage = await guestContext.newPage();
  await guestPage.goto('/profile?tab=friends');
  await expect(guestPage).toHaveURL(/\/login$/);
  await expect(guestPage.getByRole('switch', { name: 'Отображаться офлайн' })).toHaveCount(0);
  await expect(guestPage.getByRole('region', { name: 'Список друзей' })).toHaveCount(0);
});

test('item 161: F5 on /online with PENDING room restores room via «Восстановить игру» button', async ({ browser }) => {
  const page = await seedPageForUser(browser, A);
  await page.goto('/online');

  const createButton = page.getByRole('button', { name: 'Создать комнату' });
  await expect(createButton).toBeEnabled();
  await createButton.click();

  const roomCode = required(server.getActiveRoomForUser(A.id), 'created PENDING room').roomCode;
  await expect(page.locator('.online-lobby-room')).toContainText(roomCode);
  await expect
    .poll(() => page.evaluate(() => window.sessionStorage.getItem('seabattle.online.roomCode')))
    .toBe(roomCode);

  await page.reload();
  const restoreButton = page.getByRole('button', { name: 'Восстановить игру' });
  await expect(restoreButton).toBeVisible();
  await restoreButton.click();

  await expect(page.locator('.online-lobby-room')).toContainText(roomCode);
  await expect(page.getByText('Ожидаем соперника…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Я готов' })).toBeEnabled();
});

test('item 161: reconnect refetches friends, syncs active invites without duplicates and drops invites cancelled offline', async ({
  browser,
}) => {
  server.makeFriends(B.id, A.id);
  server.makeFriends(B.id, C_USER.id);
  server.makeFriends(B.id, D_USER.id);

  // B has an outgoing PENDING invite to online friend D.
  const rawD = await server.connectRawUser(D_USER.id);
  trackedRawClients.push(rawD);
  const roomB = server.createRoomForUser(B.id);
  expect(roomB.success).toBe(true);
  const roomBCode = roomB.success ? roomB.data.roomCode : '';
  const outgoingInviteAck = server.sendInviteForUser(B.id, roomBCode, D_USER.id);
  expect(outgoingInviteAck.success).toBe(true);

  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await pageB.goto('/profile?tab=friends');
  await expect(friendsRegion(pageB)).toBeVisible();
  await expect(friendRow(pageB, D_USER.displayName)).toContainText('Приглашение отправлено');

  // Two friends A and C send live invites via server protocol path -> real Socket.IO pushes to B.
  const roomA = server.createRoomForUser(A.id);
  const roomC = server.createRoomForUser(C_USER.id);
  expect(roomA.success && roomC.success).toBe(true);
  const sentA = roomA.success ? server.sendInviteForUser(A.id, roomA.data.roomCode, B.id) : null;
  const sentC = roomC.success ? server.sendInviteForUser(C_USER.id, roomC.data.roomCode, B.id) : null;
  expect(sentA?.success && sentC?.success).toBe(true);
  const inviteCId = sentC !== null && sentC.success ? sentC.data.invite.id : '';

  const dialog = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Приглашение 1 из 2');
  await expect(dialog).toContainText(A.displayName);
  await expect(pageB.getByRole('dialog')).toHaveCount(1);

  const getsBefore = server.getFriendsGetCount(B.id);
  const eventsCountBeforeDrop = server.getDeliveredEvents(B.id).length;

  // Drop B's transport without Socket.IO protocol DISCONNECT -> client auto-reconnects.
  server.dropUserConnections(B.id);
  await expect.poll(() => server.getSocketCount(B.id), { timeout: 3000 }).toBe(0);

  // While B is offline: C's invite is cancelled on server and a new friend D2 is added.
  server.cancelInviteOnServer(inviteCId);
  server.addUser({ id: 'reconnect-added-friend', displayName: 'Дельта_НовыйДруг' });
  server.makeFriends(B.id, 'reconnect-added-friend');

  await expect.poll(() => server.getFriendsGetCount(B.id), { timeout: 12_000 }).toBeGreaterThan(getsBefore);
  await expect.poll(() => server.getSocketCount(B.id), { timeout: 10_000 }).toBeGreaterThan(0);

  // Reconcile via invite:sync: A's live invite stays (single window, no stale queue badge), C's cancelled invite is gone.
  await expect(dialog).toContainText(A.displayName, { timeout: 10_000 });
  await expect(dialog).not.toContainText('из 2', { timeout: 10_000 });
  await expect(pageB.getByRole('dialog')).toHaveCount(1);
  await pageB.waitForTimeout(500);
  await expect(pageB.getByRole('dialog')).toHaveCount(1);
  await expect(dialog).not.toContainText('из 2');

  // Reconnected refetch brought new friend exactly once (4 unique friend rows total, no duplicates).
  await expect(friendsRegion(pageB).locator('li')).toHaveCount(4);
  await expect(friendRow(pageB, 'Дельта_НовыйДруг')).toHaveCount(1);

  // Outgoing PENDING invite to D survived reconnect reconciliation via sync snapshot.
  await expect(friendRow(pageB, D_USER.displayName)).toContainText('Приглашение отправлено');
  await expect(friendRow(pageB, D_USER.displayName).getByRole('button', { name: 'Отменить' })).toBeEnabled();

  // No cancelled invite push reached B while offline (only room or unrelated events after drop).
  const receivedAfterDrop = server.getDeliveredEvents(B.id).slice(eventsCountBeforeDrop);
  expect(receivedAfterDrop.some((event) => JSON.stringify(event.payload).includes(inviteCId))).toBe(false);

  await dialog.getByRole('button', { name: 'Отклонить' }).click();
  await expect(pageB.getByRole('dialog')).toHaveCount(0);
});

test('item 161: F5 on /profile restores outgoing PENDING invite via invite:sync so initiator can cancel it', async ({
  browser,
}) => {
  server.makeFriends(A.id, B.id);
  const ctxB = await browser.newContext({ baseURL: BASE_URL });
  trackedContexts.push(ctxB);
  await seedAcceptanceContext(server, ctxB, B);
  const pageB = await ctxB.newPage();
  await openHome(pageB);

  const pageA = await seedPageForUser(browser, A);
  await pageA.goto('/profile?tab=friends');
  await expect(friendsRegion(pageA)).toBeVisible();

  await friendRow(pageA, B.displayName).getByRole('button', { name: 'Пригласить в бой' }).click();
  const rowBOnA = friendRow(pageA, B.displayName);
  await expect(rowBOnA).toContainText('Приглашение отправлено');
  const dialogB = pageB.getByRole('dialog', { name: 'Приглашение в бой' });
  await expect(dialogB).toBeVisible();

  const inviteId = required(
    server.getInvites().find((invite) => invite.status === 'PENDING' && invite.invitee.userId === B.id),
    'pending outgoing invite before reload',
  ).id;

  await pageA.reload();
  await expect(friendsRegion(pageA)).toBeVisible();
  const reloadedRow = friendRow(pageA, B.displayName);
  await expect(reloadedRow).toContainText('Приглашение отправлено', { timeout: 10_000 });
  await expect(reloadedRow.getByRole('button', { name: 'Отменить' })).toBeEnabled();

  // No duplicate invite or duplicate modal on invitee from initiator reload.
  await expect(dialogB).toHaveCount(1);
  expect(
    server
      .getDeliveredEvents(B.id)
      .filter((e) => e.event === INVITE_EVENTS.NEW && JSON.stringify(e.payload).includes(inviteId)),
  ).toHaveLength(1);

  await reloadedRow.getByRole('button', { name: 'Отменить' }).click();
  await expect(reloadedRow).toContainText('Приглашение отменено');
  await expect(dialogB).toHaveCount(0);
  expect(server.getInvite(inviteId)?.status).toBe('CANCELLED');
});
