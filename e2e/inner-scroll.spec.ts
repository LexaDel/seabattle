import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';
import { mockFriendsOverview, mockMatchDetail, mockProfileStats } from './profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const AVAILABILITY = { shots: true, shipStats: true, boards: true, rating: true };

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

function makeHistoryItems(count: number, page: number, limit: number) {
  return Array.from({ length: count }, (_, index) => {
    const n = (page - 1) * limit + index + 1;
    return {
      id: `match-${page}-${index + 1}`,
      mode: n % 3 === 0 ? 'AI' : 'ONLINE',
      aiDifficulty: n % 3 === 0 ? 'medium' : null,
      status: 'FINISHED',
      result: n % 2 === 0 ? 'win' : 'loss',
      opponent: { userId: `opp-${n}`, displayName: `Соперник Номер ${n}` },
      finishedAt: new Date(Date.UTC(2026, 11, 30, 12, 0) - n * 3600_000).toISOString(),
      startedAt: new Date(Date.UTC(2026, 11, 30, 11, 0) - n * 3600_000).toISOString(),
      durationSec: 600,
      shots: 30,
      hits: 15,
      misses: 15,
      accuracy: 0.5,
      rating: n % 3 === 0 ? null : { before: 1000 + n, after: 1012 + n, delta: 12 },
      dataAvailability: n % 3 === 0 ? { ...AVAILABILITY, rating: false } : AVAILABILITY,
    };
  });
}

async function mockPaginatedHistory(page: Page, total = 45): Promise<void> {
  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      const url = new URL(route.request().url());
      const currentPage = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
      const limit = Math.max(1, Number(url.searchParams.get('limit') ?? '20'));
      const totalPages = Math.ceil(total / limit);
      const start = (currentPage - 1) * limit;
      const count = Math.max(0, Math.min(limit, total - start));

      await fulfillJson(route, 200, {
        success: true,
        data: {
          items: makeHistoryItems(count, currentPage, limit),
          pagination: { page: currentPage, limit, total, totalPages },
        },
      });
    },
  );
}

async function mockRating(page: Page): Promise<void> {
  const allRows = Array.from({ length: 130 }, (_, index) => ({
    rank: index + 1,
    userId: index + 1 === 120 ? ONLINE_HOST.id : `user-r-${index + 1}`,
    displayName: index + 1 === 120 ? ONLINE_HOST.displayName : `Игрок ${index + 1}`,
    rating: 2000 - index * 5,
    wins: 30,
    losses: 20,
    matchesPlayed: 50,
  }));

  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      const url = new URL(route.request().url());
      const currentPage = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
      const limit = Math.max(1, Number(url.searchParams.get('limit') ?? '100'));
      const start = (currentPage - 1) * limit;

      await fulfillJson(route, 200, {
        success: true,
        data: {
          items: allRows.slice(start, start + limit),
          pagination: {
            page: currentPage,
            limit,
            total: allRows.length,
            totalPages: Math.ceil(allRows.length / limit),
          },
          me: {
            ranked: true,
            rank: 120,
            rating: 2000 - 119 * 5,
            wins: 30,
            losses: 20,
            matchesPlayed: 50,
          },
        },
      });
    },
  );
}

test.beforeEach(async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockProfileStats(page);
  await page.addInitScript(() => {
    document.documentElement.style.scrollBehavior = 'auto';
  });
});

test('rating Table scrolls inside bounded container and keeps footer pagination fixed next to it', async ({ page }) => {
  await mockRating(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/rating');

  const viewport = page.getByRole('region', { name: 'Таблица рейтинга' });
  const pagination = page.getByRole('navigation', { name: 'Страницы рейтинга' });
  await expect(viewport).toBeVisible();
  await expect(pagination).toBeVisible();

  const initial = await page.evaluate(() => {
    const vp = document.querySelector('.rating-leaderboard .ui-table__viewport') as HTMLElement;
    const pag = document.querySelector('.rating-leaderboard .ui-table__footer') as HTMLElement;
    const vr = vp.getBoundingClientRect();
    const pr = pag.getBoundingClientRect();
    return {
      clientHeight: vp.clientHeight,
      scrollHeight: vp.scrollHeight,
      viewportHeight: vr.height,
      gapToFooter: pr.top - vr.bottom,
      footerTop: pr.top,
      windowScrollY: window.scrollY,
    };
  });

  expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);
  expect(initial.viewportHeight).toBeLessThanOrEqual(400);
  expect(initial.gapToFooter).toBeLessThanOrEqual(2);

  await viewport.evaluate((el) => {
    (el as HTMLElement).scrollTop = 600;
  });

  const afterInnerScroll = await page.evaluate(() => {
    const vp = document.querySelector('.rating-leaderboard .ui-table__viewport') as HTMLElement;
    const pag = document.querySelector('.rating-leaderboard .ui-table__footer') as HTMLElement;
    return { footerTop: pag.getBoundingClientRect().top, windowScrollY: window.scrollY, scrollTop: vp.scrollTop };
  });

  expect(afterInnerScroll.scrollTop).toBe(600);
  expect(afterInnerScroll.footerTop).toBeCloseTo(initial.footerTop, 1);
  expect(afterInnerScroll.windowScrollY).toBe(initial.windowScrollY);

  await viewport.evaluate((el) => {
    el.scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  const visibleBox = await pagination.boundingBox();
  expect(visibleBox).not.toBeNull();
  expect((visibleBox?.y ?? 0) + (visibleBox?.height ?? 0)).toBeLessThanOrEqual(800);
  expect(visibleBox?.y ?? 0).toBeGreaterThanOrEqual(0);

  await viewport.focus();
  await expect.poll(() => viewport.evaluate((el) => (el as HTMLElement).scrollTop)).toBe(600);
  await page.keyboard.press('Home');
  await expect.poll(() => viewport.evaluate((el) => (el as HTMLElement).scrollTop)).toBe(0);
  await page.keyboard.press('End');
  await expect.poll(() => viewport.evaluate((el) => (el as HTMLElement).scrollTop)).toBeGreaterThan(0);

  await viewport.evaluate((el) => {
    (el as HTMLElement).scrollTop = 500;
  });
  await pagination.getByRole('button', { name: 'Страница 2' }).click();
  await expect(page.getByText('Игрок 101', { exact: true })).toBeVisible();
  await expect.poll(() => viewport.evaluate((el) => (el as HTMLElement).scrollTop)).toBe(0);
});

test('rating jump to my page centers current user row inside Table viewport', async ({ page }) => {
  await mockRating(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/rating');

  await page.getByRole('region', { name: 'Ваша позиция' }).getByRole('button', { name: 'К моей позиции' }).click();

  const list = page.getByRole('list', { name: 'Таблица рейтинга' });
  await expect(list.locator('.ui-leaderboard-row--me')).toBeVisible();
  const viewport = page.getByRole('region', { name: 'Таблица рейтинга' });
  await expect.poll(() => viewport.evaluate((el) => (el as HTMLElement).scrollTop)).toBeGreaterThan(0);
});

test('history desktop Table scrolls inside container with sticky header and footer pagination in view', async ({
  page,
}) => {
  await mockPaginatedHistory(page, 45);
  await mockMatchDetail(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/history');

  const table = page.getByRole('table', { name: 'Список матчей' });
  const pagination = page.getByRole('navigation', { name: 'Страницы истории матчей' });
  await expect(table).toBeVisible();
  await expect(pagination).toBeVisible();

  const metrics = await page.evaluate(() => {
    const wrap = document.querySelector('.history .ui-table__viewport') as HTMLElement;
    const footer = document.querySelector('.history .ui-table__footer') as HTMLElement;
    const th = document.querySelector('.history__table th') as HTMLElement;
    const wr = wrap.getBoundingClientRect();
    return {
      clientHeight: wrap.clientHeight,
      scrollHeight: wrap.scrollHeight,
      headerOffsetFromWrap: th.getBoundingClientRect().top - wr.top,
      footerTop: footer.getBoundingClientRect().top,
      wrapBottom: wr.bottom,
    };
  });

  expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
  expect(metrics.clientHeight).toBeLessThanOrEqual(400);
  expect(Math.abs(metrics.headerOffsetFromWrap)).toBeLessThanOrEqual(2);
  expect(metrics.footerTop - metrics.wrapBottom).toBeLessThanOrEqual(2);

  await page.evaluate(() => {
    (document.querySelector('.history .ui-table__viewport') as HTMLElement).scrollTop = 300;
  });

  const scrolled = await page.evaluate(() => {
    const wrap = document.querySelector('.history .ui-table__viewport') as HTMLElement;
    const footer = document.querySelector('.history .ui-table__footer') as HTMLElement;
    const th = document.querySelector('.history__table th') as HTMLElement;
    return {
      wrapScrollTop: wrap.scrollTop,
      footerTop: footer.getBoundingClientRect().top,
      headerOffsetFromWrap: th.getBoundingClientRect().top - wrap.getBoundingClientRect().top,
    };
  });

  expect(scrolled.wrapScrollTop).toBe(300);
  expect(scrolled.footerTop).toBeCloseTo(metrics.footerTop, 1);
  expect(Math.abs(scrolled.headerOffsetFromWrap)).toBeLessThanOrEqual(2);

  await page.evaluate(() => {
    (document.querySelector('.history .ui-table__viewport') as HTMLElement).scrollIntoView({
      block: 'start',
      behavior: 'instant',
    });
  });

  const pagBox = await pagination.boundingBox();
  expect(pagBox).not.toBeNull();
  expect((pagBox?.y ?? 0) + (pagBox?.height ?? 0)).toBeLessThanOrEqual(800);

  await pagination.getByRole('button', { name: 'Страница 2' }).click();
  await expect(page.getByText('Соперник Номер 22', { exact: true })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (document.querySelector('.history .ui-table__viewport') as HTMLElement).scrollTop))
    .toBe(0);
});

test('history mobile cards scroll inside Table viewport and keep pagination reachable', async ({ page }) => {
  await mockPaginatedHistory(page, 45);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/history');

  const cards = page.getByRole('list', { name: 'Список матчей' });
  const pagination = page.getByRole('navigation', { name: 'Страницы истории матчей' });
  await expect(cards).toBeVisible();
  await expect(pagination).toBeVisible();

  const initial = await page.evaluate(() => {
    const vp = document.querySelector('.history .ui-table__viewport') as HTMLElement;
    const footer = document.querySelector('.history .ui-table__footer') as HTMLElement;
    const vr = vp.getBoundingClientRect();
    const fr = footer.getBoundingClientRect();
    return {
      clientHeight: vp.clientHeight,
      scrollHeight: vp.scrollHeight,
      listHeight: vr.height,
      gap: fr.top - vr.bottom,
      footerTop: fr.top,
    };
  });

  expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);
  expect(initial.listHeight).toBeLessThanOrEqual(380);
  expect(initial.gap).toBeLessThanOrEqual(2);

  await page.evaluate(() => {
    (document.querySelector('.history .ui-table__viewport') as HTMLElement).scrollTop = 350;
  });
  await expect
    .poll(() => page.evaluate(() => (document.querySelector('.history .ui-table__viewport') as HTMLElement).scrollTop))
    .toBe(350);

  const afterFooterTop = await page.evaluate(
    () => (document.querySelector('.history .ui-table__footer') as HTMLElement).getBoundingClientRect().top,
  );
  expect(afterFooterTop).toBeCloseTo(initial.footerTop, 1);

  await page.evaluate(() => {
    (document.querySelector('.history .ui-table__viewport') as HTMLElement).scrollIntoView({
      block: 'start',
      behavior: 'instant',
    });
  });
  const pagBox = await pagination.boundingBox();
  expect(pagBox).not.toBeNull();
  expect((pagBox?.y ?? 0) + (pagBox?.height ?? 0)).toBeLessThanOrEqual(800);

  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
