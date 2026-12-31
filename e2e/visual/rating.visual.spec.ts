import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { blurActiveElement, seedRandom } from '../helpers';
import { ONLINE_HOST, seedOnlineUser } from '../onlineLobbyServer';
import { mockFriendsOverview, mockProfileStats } from '../profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const RATING_ITEMS = [
  { rank: 1, userId: 'user-top-1', displayName: 'Адмирал_Х', rating: 3120, wins: 104, losses: 48, matchesPlayed: 152 },
  {
    rank: 2,
    userId: 'user-top-2',
    displayName: 'Морской_Волк',
    rating: 2840,
    wins: 87,
    losses: 53,
    matchesPlayed: 140,
  },
  {
    rank: 3,
    userId: 'user-top-3',
    displayName: 'Капитан_Немо',
    rating: 2715,
    wins: 79,
    losses: 57,
    matchesPlayed: 136,
  },
  { rank: 4, userId: 'user-top-4', displayName: 'Боцман', rating: 2580, wins: 70, losses: 58, matchesPlayed: 128 },
  { rank: 5, userId: 'user-top-5', displayName: 'Штурман', rating: 2490, wins: 65, losses: 55, matchesPlayed: 120 },
  { rank: 6, userId: 'user-top-6', displayName: 'Мичман', rating: 2410, wins: 61, losses: 57, matchesPlayed: 118 },
  { rank: 7, userId: 'user-top-7', displayName: 'Юнга', rating: 2350, wins: 59, losses: 56, matchesPlayed: 115 },
  {
    rank: 8,
    userId: ONLINE_HOST.id,
    displayName: ONLINE_HOST.displayName,
    rating: 2290,
    wins: 74,
    losses: 54,
    matchesPlayed: 128,
  },
  { rank: 9, userId: 'user-top-9', displayName: 'Лоцман', rating: 2210, wins: 54, losses: 56, matchesPlayed: 110 },
  {
    rank: 10,
    userId: 'user-top-10',
    displayName: 'Боцман_Дальнего_Плавания_Северного_Флота',
    rating: 2150,
    wins: 51,
    losses: 57,
    matchesPlayed: 108,
  },
];

const DEFAULT_ME = {
  ranked: true,
  rank: 8,
  rating: 2290,
  wins: 74,
  losses: 54,
  matchesPlayed: 128,
};

const UNRANKED_ME = {
  ranked: false,
  rank: null,
  rating: null,
  wins: 3,
  losses: 2,
  matchesPlayed: 5,
};

const DEFAULT_RESULT = {
  items: RATING_ITEMS,
  pagination: { page: 1, limit: 100, total: 10, totalPages: 1 },
  me: DEFAULT_ME,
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

async function mockRating(page: Page, result: unknown = DEFAULT_RESULT): Promise<void> {
  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      await fulfillJson(route, 200, { success: true, data: result });
    },
  );
}

async function openRating(page: Page): Promise<void> {
  await page.goto('/rating');
  await expect(page.getByRole('heading', { name: 'Рейтинг игроков' })).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page, width: number): Promise<void> {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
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
  await mockFriendsOverview(page);
});

test('rating overview desktop in light theme', async ({ page }) => {
  await mockRating(page);
  await openRating(page);

  await expect(page.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Таблица рейтинга' }).getByRole('listitem')).toHaveCount(7);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-overview.png', { fullPage: true });
});

test('rating overview desktop in dark theme', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockRating(page);
  await openRating(page);

  await expect(page.getByText('Игроков в рейтинге: 10')).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-overview-dark.png', { fullPage: true });
});

test('rating loading state', async ({ page }) => {
  const gate = createGate();
  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      await gate.promise;
      await fulfillJson(route, 200, { success: true, data: DEFAULT_RESULT });
    },
  );
  await openRating(page);

  await expect(page.getByRole('status').filter({ hasText: 'Загрузка рейтинга…' })).toBeVisible();

  try {
    await blurActiveElement(page);
    await expect(page).toHaveScreenshot('rating-loading.png', { fullPage: true });
  } finally {
    gate.release();
  }
});

test('rating empty state with play online CTA', async ({ page }) => {
  await mockRating(page, {
    items: [],
    pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
    me: UNRANKED_ME,
  });
  await openRating(page);

  await expect(page.getByText(/В рейтинге пока нет игроков/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Играть онлайн' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-empty.png', { fullPage: true });
});

test('rating error state with retry button', async ({ page }) => {
  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      await fulfillJson(route, 500, {
        success: false,
        status: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    },
  );
  await openRating(page);

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-error.png', { fullPage: true });
});

test('rating unranked current user with populated leaderboard', async ({ page }) => {
  await mockRating(page, {
    ...DEFAULT_RESULT,
    items: RATING_ITEMS.map((item) => (item.userId === ONLINE_HOST.id ? { ...item, userId: 'user-other-8' } : item)),
    me: UNRANKED_ME,
  });
  await openRating(page);

  const meCard = page.getByRole('region', { name: 'Ваша позиция' });
  await expect(meCard.getByText('Вы ещё не в рейтинге')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Таблица рейтинга' }).locator('.ui-leaderboard-row--me')).toHaveCount(0);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-unranked-me.png', { fullPage: true });
});

test('rating current user outside top-100 with jump action', async ({ page }) => {
  await mockRating(page, {
    items: RATING_ITEMS.slice(0, 7).map((item) => ({ ...item, userId: item.userId })),
    pagination: { page: 1, limit: 100, total: 160, totalPages: 2 },
    me: { ranked: true, rank: 118, rating: 1480, wins: 40, losses: 52, matchesPlayed: 92 },
  });
  await openRating(page);

  await expect(page.getByText('Ваше место (118) на другой странице таблицы')).toBeVisible();
  await expect(page.getByRole('button', { name: 'К моей позиции' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-me-outside-top100.png', { fullPage: true });
});

test('rating page 2 with rows only and current user highlighted', async ({ page }) => {
  const pageOne = {
    items: RATING_ITEMS.slice(0, 5),
    pagination: { page: 1, limit: 100, total: 120, totalPages: 2 },
    me: { ranked: true, rank: 108, rating: 1470, wins: 45, losses: 50, matchesPlayed: 95 },
  };
  const pageTwo = {
    items: [
      { rank: 107, userId: 'u107', displayName: 'Игрок 107', rating: 1490, wins: 46, losses: 50, matchesPlayed: 96 },
      {
        rank: 108,
        userId: ONLINE_HOST.id,
        displayName: ONLINE_HOST.displayName,
        rating: 1470,
        wins: 45,
        losses: 50,
        matchesPlayed: 95,
      },
      { rank: 109, userId: 'u109', displayName: 'Игрок 109', rating: 1462, wins: 44, losses: 51, matchesPlayed: 95 },
    ],
    pagination: { page: 2, limit: 100, total: 120, totalPages: 2 },
    me: { ranked: true, rank: 108, rating: 1470, wins: 45, losses: 50, matchesPlayed: 95 },
  };

  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      const currentPage = new URL(route.request().url()).searchParams.get('page');
      await fulfillJson(route, 200, { success: true, data: currentPage === '2' ? pageTwo : pageOne });
    },
  );

  await openRating(page);
  await expect(page.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Страницы рейтинга' }).getByRole('button', { name: 'Страница 2' }).click();

  await expect(page.getByText('Вы показаны на текущей странице рейтинга')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Таблица рейтинга' }).getByRole('listitem')).toHaveCount(3);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-page-2.png', { fullPage: true });
});

test('rating mobile at 360px in light theme', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await mockRating(page);
  await openRating(page);

  await expect(page.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();
  await expectNoHorizontalOverflow(page, 360);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-mobile-360.png', { fullPage: true });
});

test('rating mobile at 360px in dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockRating(page);
  await openRating(page);

  await expect(page.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();
  await expectNoHorizontalOverflow(page, 360);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-mobile-dark-360.png', { fullPage: true });
});

test('rating mobile at 320px with long names and large numbers fits viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await mockRating(page, {
    items: [
      {
        rank: 1,
        userId: 'long-1',
        displayName: 'ОченьДлинноеИмяАдмиралаСеверногоФлотаБезПробелов',
        rating: 12345,
        wins: 8234,
        losses: 4111,
        matchesPlayed: 12345,
      },
      {
        rank: 2,
        userId: 'long-2',
        displayName: 'AnotherExtremelyLongUnbrokenPlayerDisplayName',
        rating: 12840,
        wins: 7102,
        losses: 3898,
        matchesPlayed: 11000,
      },
      {
        rank: 3,
        userId: 'long-3',
        displayName: 'Капитан_С_Очень_Длинным_Позывным_1234567890',
        rating: 11200,
        wins: 6500,
        losses: 3200,
        matchesPlayed: 9700,
      },
      {
        rank: 118,
        userId: ONLINE_HOST.id,
        displayName: ONLINE_HOST.displayName,
        rating: 10105,
        wins: 5100,
        losses: 5120,
        matchesPlayed: 10220,
      },
    ],
    pagination: { page: 1, limit: 100, total: 500, totalPages: 5 },
    me: { ranked: true, rank: 118, rating: 10105, wins: 5100, losses: 5120, matchesPlayed: 10220 },
  });
  await openRating(page);

  await expect(page.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
  await expectNoHorizontalOverflow(page, 320);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-mobile-long-names-320.png', { fullPage: true });
});

test('rating tablet at 768px with streakless 6-column layout fits viewport', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await mockRating(page);
  await openRating(page);

  await expect(page.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();
  await expectNoHorizontalOverflow(page, 768);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('rating-tablet-768.png', { fullPage: true });
});
