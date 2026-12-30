import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { blurActiveElement, seedRandom } from '../helpers';
import { ONLINE_HOST, seedOnlineUser } from '../onlineLobbyServer';
import { mockFriendsOverview } from '../profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const BASE_STATS = {
  matches: 28,
  wins: 17,
  losses: 11,
  winRate: 17 / 28,
  avgAccuracy: 0.44,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 7 },
  matchesByDay: [
    { date: '2026-12-04', count: 1 },
    { date: '2026-12-05', count: 3 },
    { date: '2026-12-06', count: 2 },
    { date: '2026-12-07', count: 2 },
    { date: '2026-12-08', count: 4 },
    { date: '2026-12-09', count: 1 },
    { date: '2026-12-10', count: 3 },
    { date: '2026-12-11', count: 2 },
    { date: '2026-12-12', count: 1 },
    { date: '2026-12-13', count: 2 },
    { date: '2026-12-14', count: 3 },
    { date: '2026-12-15', count: 1 },
    { date: '2026-12-16', count: 1 },
    { date: '2026-12-17', count: 2 },
  ],
  shipsSunk: { '1': 34, '2': 22, '3': 11, '4': 6 },
  previousPeriod: null,
};

const EMPTY_STATS = {
  matches: 0,
  wins: 0,
  losses: 0,
  winRate: null,
  avgAccuracy: null,
  currentStreak: null,
  bestStreak: null,
  matchesByDay: [],
  shipsSunk: null,
  previousPeriod: null,
};

const LEGACY_PARTIAL_STATS = {
  matches: 40,
  wins: 24,
  losses: 16,
  winRate: 0.6,
  avgAccuracy: null,
  currentStreak: { result: 'win', length: 2 },
  bestStreak: { result: 'loss', length: 5 },
  matchesByDay: [
    { date: '2026-11-10', count: 12 },
    { date: '2026-11-18', count: 8 },
    { date: '2026-12-02', count: 20 },
  ],
  shipsSunk: null,
  previousPeriod: null,
};

const LARGE_STATS = {
  matches: 1234,
  wins: 876,
  losses: 358,
  winRate: 876 / 1234,
  avgAccuracy: 0.456,
  currentStreak: { result: 'win', length: 42 },
  bestStreak: { result: 'win', length: 128 },
  matchesByDay: Array.from({ length: 30 }, (_, index) => {
    const count = index === 29 ? 1234 - 29 * 41 : 41;
    const utc = new Date(Date.UTC(2026, 11, 1 + index));
    return { date: utc.toISOString().slice(0, 10), count };
  }),
  shipsSunk: { '1': 543, '2': 321, '3': 210, '4': 108 },
  previousPeriod: null,
};

async function fulfillJson(route: Route, status: number, body: unknown): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }

  await route.fulfill({
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function mockStats(page: Page, result: unknown = BASE_STATS): Promise<void> {
  await page.route(
    (url) => url.pathname === '/api/v1/auth/me/stats/extended',
    async (route: Route) => {
      await fulfillJson(route, 200, { success: true, data: result });
    },
  );
}

async function openProfile(page: Page): Promise<void> {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
}

async function expectLoadedDashboard(page: Page): Promise<void> {
  await expect(page.getByRole('region', { name: 'Расширенная статистика' })).toBeVisible();
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('28');
  await expect(page.locator('.ui-bar-chart__bar').first()).toBeVisible();
  await expect(page.getByRole('progressbar').first()).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page, width: number): Promise<void> {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

async function prepareStableScreenshot(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  await blurActiveElement(page);
}

async function scrollToTopInstant(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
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
  await mockFriendsOverview(page);
});

test('extended statistics overview in light theme', async ({ page }) => {
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-overview-light.png', { fullPage: true });
});

test('extended statistics overview in dark theme', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-overview-dark.png', { fullPage: true });
});

test('extended statistics visible data tables expanded', async ({ page }) => {
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await page.locator('.matches-by-day-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();
  await page.locator('.win-rate-ring-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();

  await expect(page.locator('.ui-bar-chart__table-viewport table')).toBeVisible();
  await expect(page.locator('.ui-win-rate-ring__table-viewport table')).toBeVisible();

  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-tables-expanded.png', { fullPage: true });
});

test('extended statistics bar tooltip on keyboard focus', async ({ page }) => {
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await page.mouse.move(0, 0);
  await page.locator('button.ui-bar-chart__bar').nth(4).focus();

  const visibleTooltip = page.locator('.ui-bar-chart__bar-wrap--tooltip-visible .ui-bar-chart__tooltip');
  await expect(visibleTooltip).toBeVisible();
  await expect(visibleTooltip.locator('.matches-by-day-chart__tooltip-count')).toHaveText('Матчи: 4');

  await expect(visibleTooltip).toBeVisible();
  await expect(page.locator('.matches-by-day-chart')).toHaveScreenshot('stats-bar-tooltip.png');
});

test('extended statistics loading state', async ({ page }) => {
  const gate = createGate();
  await page.route(
    (url) => url.pathname === '/api/v1/auth/me/stats/extended',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await fulfillJson(route, 200, { success: true });
        return;
      }
      await gate.promise;
      await fulfillJson(route, 200, { success: true, data: BASE_STATS });
    },
  );

  await openProfile(page);

  try {
    const status = page.getByRole('region', { name: 'Расширенная статистика' }).getByRole('status');
    await expect(status).toBeVisible();
    await expect(status).toHaveText('Загрузка статистики…');

    await prepareStableScreenshot(page);
    await expect(page).toHaveScreenshot('stats-loading.png', { fullPage: true });
  } finally {
    gate.release();
  }
});

test('extended statistics error state with retry button', async ({ page }) => {
  await page.route(
    (url) => url.pathname === '/api/v1/auth/me/stats/extended',
    async (route: Route) => {
      await fulfillJson(route, 503, {
        success: false,
        status: 503,
        code: 'INTERNAL_ERROR',
        message: 'Service unavailable',
      });
    },
  );

  await openProfile(page);

  const alert = page.getByRole('region', { name: 'Расширенная статистика' }).getByRole('alert');
  await expect(alert).toBeVisible();
  await expect(alert.getByRole('button', { name: 'Повторить' })).toBeVisible();

  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-error.png', { fullPage: true });
});

test('extended statistics empty state with CTA', async ({ page }) => {
  await mockStats(page, EMPTY_STATS);
  await openProfile(page);

  await expect(page.getByText(/Пока нет матчей для расширенной статистики/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Играть онлайн' })).toBeVisible();

  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-empty.png', { fullPage: true });
});

test('extended statistics legacy data with null accuracy and ships as unavailable', async ({ page }) => {
  await mockStats(page, LEGACY_PARTIAL_STATS);
  await openProfile(page);

  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('40');
  await expect(page.getByRole('progressbar')).toHaveCount(0);

  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-legacy-unavailable.png', { fullPage: true });
});

test('extended statistics mobile at 360px in light theme', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await expectNoHorizontalOverflow(page, 360);
  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-mobile-360.png', { fullPage: true });
});

test('extended statistics mobile at 360px in dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await expectNoHorizontalOverflow(page, 360);
  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-mobile-dark-360.png', { fullPage: true });
});

test('extended statistics mobile at 320px with large numbers and 30 days fits viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await mockStats(page, LARGE_STATS);
  await openProfile(page);

  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText(/^1\s?234$/);
  await expect(page.locator('.ui-bar-chart__bar')).toHaveCount(30);

  await expectNoHorizontalOverflow(page, 320);
  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-mobile-large-numbers-320.png', { fullPage: true });
});

test('extended statistics tablet at 768px fits viewport', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await mockStats(page);
  await openProfile(page);
  await expectLoadedDashboard(page);

  await expectNoHorizontalOverflow(page, 768);
  await prepareStableScreenshot(page);
  await scrollToTopInstant(page);
  await expect(page).toHaveScreenshot('stats-tablet-768.png', { fullPage: true });
});
