import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { blurActiveElement, seedRandom } from '../helpers';
import { ONLINE_HOST, seedOnlineUser } from '../onlineLobbyServer';
import { mockProfileStats } from '../profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const FRIENDS_OVERVIEW = {
  friends: [
    { userId: 'friend-1', displayName: 'Морской_Волк', online: true },
    { userId: 'friend-2', displayName: 'Капитан_Немо', online: true },
    { userId: 'friend-3', displayName: 'Боцман', online: false },
  ],
  incoming: [
    {
      id: 'req-in-1',
      sender: { userId: 'u-bob', displayName: 'Боб' },
      receiver: { userId: ONLINE_HOST.id, displayName: ONLINE_HOST.displayName },
      status: 'PENDING',
      createdAt: '2026-12-28T10:00:00.000Z',
      updatedAt: '2026-12-28T10:00:00.000Z',
      respondedAt: null,
    },
    {
      id: 'req-in-2',
      sender: { userId: 'u-anna', displayName: 'Анна' },
      receiver: { userId: ONLINE_HOST.id, displayName: ONLINE_HOST.displayName },
      status: 'PENDING',
      createdAt: '2026-12-27T10:00:00.000Z',
      updatedAt: '2026-12-27T10:00:00.000Z',
      respondedAt: null,
    },
  ],
  outgoing: [
    {
      id: 'req-out-1',
      sender: { userId: ONLINE_HOST.id, displayName: ONLINE_HOST.displayName },
      receiver: { userId: 'u-dima', displayName: 'Дмитрий' },
      status: 'PENDING',
      createdAt: '2026-12-26T10:00:00.000Z',
      updatedAt: '2026-12-26T10:00:00.000Z',
      respondedAt: null,
    },
    {
      id: 'req-out-2',
      sender: { userId: ONLINE_HOST.id, displayName: ONLINE_HOST.displayName },
      receiver: { userId: 'u-igor', displayName: 'Игорь' },
      status: 'PENDING',
      createdAt: '2026-12-25T10:00:00.000Z',
      updatedAt: '2026-12-25T10:00:00.000Z',
      respondedAt: null,
    },
  ],
};

async function mockFriendsOverview(page: Page, overview = FRIENDS_OVERVIEW): Promise<void> {
  await page.route('**/api/v1/friends*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    if (request.method() === 'GET' && url.pathname.endsWith('/friends')) {
      await route.fulfill({
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: true, data: overview }),
      });
      return;
    }

    await route.fallback();
  });
}

async function openFriendsTab(page: Page): Promise<void> {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  await page.getByRole('tab', { name: /Друзья/ }).click();
  await expect(page.getByRole('switch', { name: 'Отображаться офлайн' })).toBeVisible();
}

function createGate(): { promise: Promise<void>; release: () => void } {
  let resolveGate: (() => void) | undefined;
  const promise = new Promise<void>((resolve) => {
    resolveGate = resolve;
  });
  return { promise, release: () => resolveGate?.() };
}

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page, { wins: 12, losses: 8 });
});

test('friends tab with friends, incoming and waiting outgoing requests', async ({ page }) => {
  await mockFriendsOverview(page);
  await openFriendsTab(page);

  await expect(page.getByRole('region', { name: 'Входящие заявки' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Исходящие заявки' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Список друзей' })).toBeVisible();
  await expect(page.getByText('Ожидает ответа').first()).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('friends-tab-overview.png', { fullPage: true });
});

test('friends tab loading waiting state', async ({ page }) => {
  const gate = createGate();

  await page.route('**/api/v1/friends*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    if (request.method() === 'GET' && url.pathname.endsWith('/friends')) {
      await gate.promise;
      await route.fulfill({
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: true, data: FRIENDS_OVERVIEW }),
      });
      return;
    }

    await route.fallback();
  });

  await openFriendsTab(page);
  const loadingStatus = page.getByRole('status').filter({ hasText: 'Загружаем друзей…' });
  await expect(loadingStatus).toBeVisible();

  try {
    await blurActiveElement(page);
    await expect(page).toHaveScreenshot('friends-tab-loading.png', { fullPage: true });
  } finally {
    gate.release();
  }
});

test('remove friend confirmation modal', async ({ page }) => {
  await mockFriendsOverview(page);
  await openFriendsTab(page);
  await expect(page.getByRole('region', { name: 'Список друзей' })).toBeVisible();

  const row = page.getByRole('region', { name: 'Список друзей' }).locator('li').filter({ hasText: 'Боцман' });
  await row.getByRole('button', { name: 'Удалить' }).click();

  const dialog = page.getByRole('dialog', { name: 'Удалить друга?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('strong')).toHaveText('Боцман');

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('friends-tab-remove-modal.png', { fullPage: false });
});

test('remove friend error modal keeps friend in list', async ({ page }) => {
  await mockFriendsOverview(page);
  await page.route('**/api/v1/friends/friend-*', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    if (request.method() === 'DELETE') {
      await route.abort('failed');
      return;
    }
    await route.fallback();
  });

  await openFriendsTab(page);
  const listRegion = page.getByRole('region', { name: 'Список друзей' });
  await expect(listRegion).toBeVisible();

  const row = listRegion.locator('li').filter({ hasText: 'Боцман' });
  await row.getByRole('button', { name: 'Удалить' }).click();

  const dialog = page.getByRole('dialog', { name: 'Удалить друга?' });
  await dialog.getByRole('button', { name: 'Удалить' }).click();

  await expect(dialog.getByRole('alert')).toContainText('Не удалось подключиться к серверу');
  await expect(listRegion.locator('li').filter({ hasText: 'Боцман' })).toHaveCount(1);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('friends-tab-remove-error.png', { fullPage: false });
});

for (const width of [360, 320]) {
  test(`friends tab mobile ${width}px with icon buttons`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockFriendsOverview(page);
    await openFriendsTab(page);

    await expect(page.getByRole('region', { name: 'Входящие заявки' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Список друзей' })).toBeVisible();

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(width);

    await blurActiveElement(page);
    await expect(page).toHaveScreenshot(`friends-tab-mobile-${width}.png`, { fullPage: true });
  });
}

test('friends tab in dark theme', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockFriendsOverview(page);
  await openFriendsTab(page);

  await expect(page.getByRole('region', { name: 'Входящие заявки' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Список друзей' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('friends-tab-dark.png', { fullPage: true });
});

test('add friend modal in light theme', async ({ page }) => {
  await mockFriendsOverview(page);
  await openFriendsTab(page);

  await page.getByRole('button', { name: 'Добавить друга' }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/Имя игрока|displayName/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Отправить заявку' })).toBeVisible();

  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(1280);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('add-friend-modal.png', { fullPage: false });
});

test('add friend modal in dark theme', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockFriendsOverview(page);
  await openFriendsTab(page);

  await page.getByRole('button', { name: 'Добавить друга' }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Отправить заявку' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('add-friend-modal-dark.png', { fullPage: false });
});

test('add friend modal on mobile 360px fits viewport without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await mockFriendsOverview(page);
  await openFriendsTab(page);

  await page.getByRole('button', { name: 'Добавить друга' }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить друга' });
  await expect(dialog).toBeVisible();

  const metrics = await page.evaluate(() => {
    const box = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      dialogLeft: box?.left ?? -1,
      dialogRight: box?.right ?? -1,
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.dialogLeft).toBeGreaterThanOrEqual(0);
  expect(metrics.dialogRight).toBeLessThanOrEqual(metrics.innerWidth);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('add-friend-modal-mobile-360.png', { fullPage: false });
});
