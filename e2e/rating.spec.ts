import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { openHome } from './helpers';
import { ONLINE_HOST } from './onlineLobbyServer';
import { mockFriendsOverview, mockProfileStats } from './profileHelpers';

const AUTH_STORAGE_KEY = 'seabattle.auth.tokens';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const AUTH_USER = ONLINE_HOST;

interface RatingRowFixture {
  rank: number;
  userId: string;
  displayName: string;
  rating: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
}

interface MockRatingOptions {
  totalPlayers?: number;
  meRank?: number | null;
  failFirst?: boolean;
  longNames?: boolean;
}

interface MockRatingState {
  requestedUrls: string[];
  requestCount: () => number;
}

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

function buildRatingRows(totalPlayers: number, meRank: number | null, longNames = false): RatingRowFixture[] {
  const topNames = ['Адмирал_Х', 'Морской_Волк', 'Капитан_Немо'];
  const longName = 'ОченьДлинноеИмяИгрокаВТаблицеРейтингаБезЕдиногоПробелаДляПроверки';

  return Array.from({ length: totalPlayers }, (_, index) => {
    const rank = index + 1;
    const isMe = meRank !== null && rank === meRank;
    const displayName = isMe
      ? AUTH_USER.displayName
      : longNames && rank <= 6
        ? `${longName}${rank}`
        : (topNames[rank - 1] ?? `Игрок ${rank}`);
    const matchesPlayed = 120 + rank;
    const wins = Math.max(0, Math.round(matchesPlayed * 0.6));
    const losses = matchesPlayed - wins;

    return {
      rank,
      userId: isMe ? AUTH_USER.id : `rating-user-${rank}`,
      displayName,
      rating: 3200 - index * 8,
      wins,
      losses,
      matchesPlayed,
    };
  });
}

async function mockRatingApi(page: Page, options: MockRatingOptions = {}): Promise<MockRatingState> {
  const totalPlayers = options.totalPlayers ?? 120;
  const meRank = options.meRank === undefined ? 8 : options.meRank;
  const rows = buildRatingRows(totalPlayers, meRank, options.longNames ?? false);
  const me =
    meRank === null
      ? { ranked: false, rank: null, rating: null, wins: 0, losses: 0, matchesPlayed: 0 }
      : (() => {
          const myRow = rows.find((row) => row.rank === meRank);
          return {
            ranked: true,
            rank: meRank,
            rating: myRow?.rating ?? null,
            wins: myRow?.wins ?? 0,
            losses: myRow?.losses ?? 0,
            matchesPlayed: myRow?.matchesPlayed ?? 0,
          };
        })();
  const requestedUrls: string[] = [];
  let failedOnce = false;

  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') {
        await fulfillJson(route, 204, {});
        return;
      }

      requestedUrls.push(request.url());

      if (!request.headers().authorization) {
        await fulfillJson(route, 401, {
          success: false,
          status: 401,
          code: 'UNAUTHORIZED',
          message: 'Unauthorized',
        });
        return;
      }

      const url = new URL(request.url());
      const period = url.searchParams.get('period');
      if (period !== null && period !== 'all') {
        await fulfillJson(route, 400, {
          success: false,
          status: 400,
          code: 'UNSUPPORTED_PERIOD',
          message: 'Unsupported period',
        });
        return;
      }

      if (options.failFirst && !failedOnce) {
        failedOnce = true;
        await fulfillJson(route, 500, {
          success: false,
          status: 500,
          code: 'INTERNAL_ERROR',
          message: 'Internal server error',
        });
        return;
      }

      const pageNumber = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
      const limit = Math.max(1, Number(url.searchParams.get('limit') ?? '20'));
      const total = rows.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const start = (pageNumber - 1) * limit;

      await fulfillJson(route, 200, {
        success: true,
        data: {
          items: rows.slice(start, start + limit),
          pagination: { page: pageNumber, limit, total, totalPages },
          me,
        },
      });
    },
  );

  return {
    requestedUrls,
    requestCount: () => requestedUrls.length,
  };
}

async function seedVerifiedUser(page: Page, user = AUTH_USER): Promise<void> {
  await page.addInitScript(
    ({ key, tokens }) => {
      window.localStorage.setItem(key, JSON.stringify(tokens));
    },
    {
      key: AUTH_STORAGE_KEY,
      tokens: { accessToken: `token-${user.id}`, refreshToken: `refresh-${user.id}` },
    },
  );

  await page.route(
    (url) => url.pathname === '/api/v1/auth/me',
    async (route: Route) => {
      await fulfillJson(route, 200, { success: true, data: user });
    },
  );
}

test.beforeEach(async ({ page }) => {
  await mockFriendsOverview(page);
  await mockProfileStats(page);
  await page.route(
    (url) => url.pathname === '/api/v1/health',
    async (route: Route) => {
      await fulfillJson(route, 200, { status: 'ok' });
    },
  );
});

test('guest is redirected to login and unverified user is redirected to home', async ({ page }) => {
  const guestState = await mockRatingApi(page);
  await page.goto('/rating');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  expect(guestState.requestCount()).toBe(0);

  const unverified = { ...AUTH_USER, id: 'user-unverified', emailVerified: false };
  await seedVerifiedUser(page, unverified);
  const verifiedState = await mockRatingApi(page);
  await page.goto('/rating');

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  expect(verifiedState.requestCount()).toBe(0);
});

test('opens from navigation, shows real top-3 podium and rows, and survives reload on /rating', async ({ page }) => {
  await seedVerifiedUser(page);
  const ratingState = await mockRatingApi(page, { totalPlayers: 120, meRank: 8 });
  await openHome(page);

  await page.getByRole('navigation', { name: 'Основная навигация' }).getByRole('link', { name: 'Рейтинг' }).click();

  await expect(page).toHaveURL(/\/rating$/);
  await expect(page.getByRole('heading', { name: 'Рейтинг игроков' })).toBeVisible();
  await expect(page.getByText('Рейтинг за всё время')).toBeVisible();
  await expect(page.getByText('Игроков в рейтинге: 120')).toBeVisible();

  const podium = page.getByRole('list', { name: 'Три лучших игрока' });
  await expect(podium.getByRole('listitem')).toHaveCount(3);
  await expect(podium.getByText('Адмирал_Х')).toBeVisible();
  await expect(podium.getByText('Морской_Волк')).toBeVisible();
  await expect(podium.getByText('Капитан_Немо')).toBeVisible();

  const table = page.getByRole('list', { name: 'Таблица рейтинга' });
  await expect(table.getByRole('listitem')).toHaveCount(97);
  await expect(table.getByText('Боцман', { exact: true })).toHaveCount(0);
  await expect(table.getByText('Игрок 4', { exact: true })).toBeVisible();
  await expect(table.locator('.ui-leaderboard-row--me')).toHaveCount(1);
  await expect(table.locator('.ui-leaderboard-row--me').getByText('Вы')).toBeVisible();

  await expect(page.getByRole('button', { name: 'Сезон' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Неделя' })).toHaveCount(0);
  await expect(page.getByText('Серия')).toHaveCount(0);
  await expect(page.getByText('обновляется каждый час')).toHaveCount(0);

  for (const url of ratingState.requestedUrls) {
    expect(new URL(url).searchParams.get('period')).not.toBe('week');
    expect(new URL(url).searchParams.get('period')).not.toBe('season');
  }

  await page.reload();

  await expect(page).toHaveURL(/\/rating$/);
  await expect(page.getByRole('heading', { name: 'Рейтинг игроков' })).toBeVisible();
  await expect(page.getByText('Игроков в рейтинге: 120')).toBeVisible();
});

test('handles current user outside top-100 with jump to their page and back via pagination', async ({ page }) => {
  await seedVerifiedUser(page);
  await mockRatingApi(page, { totalPlayers: 250, meRank: 145 });
  await page.goto('/rating');

  await expect(page.getByRole('heading', { name: 'Рейтинг игроков' })).toBeVisible();

  const meCard = page.getByRole('region', { name: 'Ваша позиция' });
  await expect(meCard.getByText('Ваше место (145) на другой странице таблицы')).toBeVisible();
  await expect(meCard.locator('.rating-me__value--rating')).toContainText(/2\s?048/);

  const table = page.getByRole('list', { name: 'Таблица рейтинга' });
  await expect(table.getByText('Alice')).toHaveCount(0);

  await meCard.getByRole('button', { name: 'К моей позиции' }).click();

  await expect(meCard.getByText('Вы показаны на текущей странице рейтинга')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Три лучших игрока' })).toHaveCount(0);
  const meRow = table.locator('.ui-leaderboard-row--me');
  await expect(meRow).toHaveCount(1);
  await expect(meRow.getByText('Alice')).toBeVisible();
  await expect(meRow.locator('.ui-leaderboard-row__rank')).toContainText('145');

  await page.getByRole('navigation', { name: 'Страницы рейтинга' }).getByRole('button', { name: 'Страница 1' }).click();
  await expect(page.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
});

test('shows unranked current user without fake 1000 and navigates to online lobby', async ({ page }) => {
  await seedVerifiedUser(page);
  await mockRatingApi(page, { totalPlayers: 30, meRank: null });
  await page.goto('/rating');

  const meCard = page.getByRole('region', { name: 'Ваша позиция' });
  await expect(meCard.getByText('Вы ещё не в рейтинге')).toBeVisible();
  await expect(meCard.getByText('1 000')).toHaveCount(0);
  await expect(meCard.getByText('1000')).toHaveCount(0);

  await meCard.getByRole('button', { name: 'Играть онлайн' }).click();
  await expect(page).toHaveURL(/\/online$/);
});

test('shows empty leaderboard state with CTA to play online', async ({ page }) => {
  await seedVerifiedUser(page);
  await mockRatingApi(page, { totalPlayers: 0, meRank: null });
  await page.goto('/rating');

  await expect(page.getByText(/В рейтинге пока нет игроков/)).toBeVisible();
  await expect(page.getByRole('list')).toHaveCount(0);

  await page.getByRole('button', { name: 'Играть онлайн' }).click();
  await expect(page).toHaveURL(/\/online$/);
});

test('shows error alert with retry and recovers after retry click', async ({ page }) => {
  await seedVerifiedUser(page);
  await mockRatingApi(page, { failFirst: true });
  await page.goto('/rating');

  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить рейтинг');
  await page.getByRole('button', { name: 'Повторить' }).click();

  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();
});

test('supports English locale and fits tablet 768, mobile 360 and 320 viewports without overflow', async ({ page }) => {
  await seedVerifiedUser(page);
  await mockRatingApi(page, { totalPlayers: 120, meRank: 5, longNames: true });
  await page.addInitScript(() => {
    window.localStorage.setItem('seabattle.locale', 'en');
  });
  await page.goto('/rating');

  await expect(page.getByRole('heading', { name: 'Player rating' })).toBeVisible();
  await expect(page.getByText('Ranked players: 120')).toBeVisible();

  const list = page.getByRole('list', { name: 'Rating leaderboard' });

  for (const width of [768, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(list).toBeVisible();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(width);
  }
});

test('keeps leaderboard header and row columns aligned on tablet width', async ({ page }) => {
  await seedVerifiedUser(page);
  await mockRatingApi(page, { totalPlayers: 20, meRank: 6 });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/rating');

  await expect(page.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();

  const positions = await page.evaluate(() => {
    const header = document.querySelector('.rating-leaderboard__header')?.getBoundingClientRect();
    const row = document.querySelector('.ui-leaderboard-row')?.getBoundingClientRect();
    const ratingHeaderCells = Array.from(document.querySelectorAll('.rating-leaderboard .ui-table-header__cell'));
    const lastHeaderCell = ratingHeaderCells.at(-1)?.getBoundingClientRect();
    const ratingStat = document
      .querySelector('.ui-leaderboard-row')
      ?.querySelector('.ui-leaderboard-row__stat:last-child')
      ?.getBoundingClientRect();
    return {
      headerLeft: header?.left,
      headerRatingLeft: lastHeaderCell?.left,
      rowRatingLeft: ratingStat?.left,
      firstRowHeight: row?.height,
    };
  });

  expect(positions.headerRatingLeft).toBeDefined();
  expect(positions.rowRatingLeft).toBeDefined();
  expect(Math.abs((positions.headerRatingLeft ?? 0) - (positions.rowRatingLeft ?? 0))).toBeLessThanOrEqual(2);
  expect(positions.firstRowHeight ?? 0).toBeLessThan(90);
});
