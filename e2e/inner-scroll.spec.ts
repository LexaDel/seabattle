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

async function mockRatingWithDelay(page: Page, delayMs: number): Promise<void> {
  const allRows = Array.from({ length: 130 }, (_, index) => ({
    rank: index + 1,
    userId: `user-rd-${index + 1}`,
    displayName: `Рейтинг Игрок ${index + 1}`,
    rating: 2100 - index * 4,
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
      await new Promise((resolve) => setTimeout(resolve, delayMs));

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
          me: { ranked: true, rank: 5, rating: 2084, wins: 30, losses: 20, matchesPlayed: 50 },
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
  await page.evaluate(async () => {
    const el = document.querySelector('.rating-leaderboard .ui-table__viewport') as HTMLElement;
    await new Promise<void>((resolve) => {
      let last = -1;
      const tick = () => {
        if (Math.abs(el.scrollTop - last) < 0.5 && el.scrollTop > 0) {
          resolve();
        } else {
          last = el.scrollTop;
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });
  });

  await viewport.evaluate((el) => {
    (el as HTMLElement).scrollTop = 500;
  });
  await expect.poll(() => viewport.evaluate((el) => (el as HTMLElement).scrollTop)).toBe(500);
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

test('switching rating pages back to page 1 keeps window scroll, viewport DOM and pagination focus stable', async ({
  page,
}) => {
  await mockRatingWithDelay(page, 160);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/rating');

  const pagination = page.getByRole('navigation', { name: 'Страницы рейтинга' });
  await expect(pagination).toBeVisible();
  await expect(page.getByText('Рейтинг Игрок 4', { exact: true })).toBeVisible();

  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  });
  const yStart = await page.evaluate(() => window.scrollY);
  expect(yStart).toBeGreaterThan(0);

  const headerTopOnScroll = await page.evaluate(
    () => (document.querySelector('.layout-header') as HTMLElement).getBoundingClientRect().top,
  );
  expect(Math.abs(headerTopOnScroll)).toBeLessThanOrEqual(1);
  await expect(page.locator('.layout-header').getByRole('link', { name: 'Рейтинг' })).toBeVisible();

  const viewportBefore = await page.evaluate(() => document.querySelector('.rating-leaderboard .ui-table__viewport'));

  const yBeforeClickP2 = await page.evaluate(() => window.scrollY);
  const pageTwoButton = pagination.getByRole('button', { name: 'Страница 2' });
  await pageTwoButton.click();

  const yDuringPageTwoLoad = await page.evaluate(() => window.scrollY);
  expect(Math.abs(yDuringPageTwoLoad - yBeforeClickP2)).toBeLessThanOrEqual(2);
  await expect(pagination).toBeVisible();

  await expect(page.getByText('Рейтинг Игрок 101', { exact: true })).toBeVisible();
  await expect(pagination.getByRole('button', { name: 'Страница 2' })).toHaveAttribute('aria-current', 'page');

  const yBeforeClickP1 = await page.evaluate(() => window.scrollY);
  const pageOneButton = pagination.getByRole('button', { name: 'Страница 1' });
  await pageOneButton.click();

  const yDuringPageOneLoad = await page.evaluate(() => window.scrollY);
  expect(Math.abs(yDuringPageOneLoad - yBeforeClickP1)).toBeLessThanOrEqual(2);

  await expect(page.getByText('Рейтинг Игрок 4', { exact: true })).toBeVisible();
  await expect(page.getByText('Рейтинг Игрок 101', { exact: true })).toHaveCount(0);

  const finalState = await page.evaluate(() => ({
    scrollY: window.scrollY,
    activeText: (document.activeElement as HTMLElement | null)?.textContent?.trim(),
    headerTop: (document.querySelector('.layout-header') as HTMLElement).getBoundingClientRect().top,
  }));
  expect(finalState.scrollY).toBeGreaterThan(Math.min(yBeforeClickP1, yStart) - 10);
  expect(finalState.activeText).toBe('1');
  expect(Math.abs(finalState.headerTop)).toBeLessThanOrEqual(1);
  expect(viewportBefore).not.toBeNull();
});

test('history pagination switches do not collapse table or move pagination while page 1 reloads', async ({ page }) => {
  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      const url = new URL(route.request().url());
      const currentPage = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
      const limit = 20;
      const start = (currentPage - 1) * limit;
      const items = Array.from({ length: 20 }, (_, i) => {
        const n = start + i + 1;
        return {
          id: `m-delay-${n}`,
          mode: 'ONLINE',
          aiDifficulty: null,
          status: 'FINISHED',
          result: 'win',
          opponent: { userId: `o${n}`, displayName: `МатчОппонент ${n}` },
          finishedAt: '2026-12-29T12:00:00.000Z',
          startedAt: '2026-12-29T11:00:00.000Z',
          durationSec: 600,
          shots: 30,
          hits: 15,
          misses: 15,
          accuracy: 0.5,
          rating: { before: 1000, after: 1012, delta: 12 },
          dataAvailability: AVAILABILITY,
        };
      });
      await new Promise((resolve) => setTimeout(resolve, 160));
      await fulfillJson(route, 200, {
        success: true,
        data: { items, pagination: { page: currentPage, limit, total: 60, totalPages: 3 } },
      });
    },
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/history');

  const pagination = page.getByRole('navigation', { name: 'Страницы истории матчей' });
  await expect(pagination).toBeVisible();
  await expect(page.getByText('МатчОппонент 1', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Страница 2' }).click();
  const handleAfterClick2 = await page.getByRole('table', { name: 'Список матчей' }).elementHandle();
  expect(await handleAfterClick2.evaluate((el) => el.isConnected)).toBe(true);

  await expect(page.getByText('МатчОппонент 21', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Страница 1' }).click();
  const handleAfterClick1 = await page.getByRole('table', { name: 'Список матчей' }).elementHandle();
  expect(await handleAfterClick1.evaluate((el) => el.isConnected)).toBe(true);

  await expect(page.getByText('МатчОппонент 1', { exact: true })).toBeVisible();
  await expect(pagination.getByRole('button', { name: 'Страница 1' })).toHaveAttribute('aria-current', 'page');
  const activeLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  expect(activeLabel).toBe('Страница 1');
});

test('history match detail opens as bounded modal dialog, locks background and restores focus on Escape', async ({
  page,
}) => {
  await mockPaginatedHistory(page, 20);
  await mockMatchDetail(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/history');

  const trigger = page.getByRole('button', { name: /Детали матча/ }).first();
  await expect(trigger).toBeVisible();
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Детали матча' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(dialog.getByRole('heading', { name: 'Показатели игроков' })).toBeVisible();

  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.y ?? 0).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(800);

  const inertLocked = await page.evaluate(() => (document.getElementById('container') as HTMLElement | null)?.inert);
  expect(inertLocked).toBe(true);

  await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(dialog).toHaveCount(0);
  const inertReleased = await page.evaluate(() => (document.getElementById('container') as HTMLElement | null)?.inert);
  expect(inertReleased).toBe(false);
  await expect
    .poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('aria-expanded')))
    .toBe('false');
  const focusedLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  expect(focusedLabel.startsWith('Детали матча')).toBe(true);
});

test('history and rating table headers share identical font size, weight and letter spacing', async ({ page }) => {
  await mockPaginatedHistory(page, 20);
  await page.goto('/history');
  await expect(page.getByRole('table', { name: 'Список матчей' })).toBeVisible();

  const historyHeaderStyle = await page.evaluate(() => {
    const cell = document.querySelector('.history__table .ui-table-header__cell') as HTMLElement;
    const cs = getComputedStyle(cell);
    return {
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      letterSpacing: cs.letterSpacing,
      textTransform: cs.textTransform,
    };
  });

  await mockRating(page);
  await page.goto('/rating');
  await expect(page.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();

  const ratingHeaderStyle = await page.evaluate(() => {
    const cell = document.querySelector('.rating-leaderboard .ui-table-header__cell') as HTMLElement;
    const cs = getComputedStyle(cell);
    return {
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      letterSpacing: cs.letterSpacing,
      textTransform: cs.textTransform,
    };
  });

  expect(ratingHeaderStyle.fontSize).toBe(historyHeaderStyle.fontSize);
  expect(ratingHeaderStyle.fontSize).toBe('12px');
  expect(ratingHeaderStyle.fontWeight).toBe(historyHeaderStyle.fontWeight);
  expect(ratingHeaderStyle.letterSpacing).toBe(historyHeaderStyle.letterSpacing);
  expect(ratingHeaderStyle.textTransform).toBe('uppercase');
});
