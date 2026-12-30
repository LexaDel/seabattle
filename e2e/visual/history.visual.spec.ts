import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { blurActiveElement, seedRandom } from '../helpers';
import { ONLINE_HOST, seedOnlineUser } from '../onlineLobbyServer';
import { mockFriendsOverview, mockMatchDetail, mockProfileStats } from '../profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const FULL_AVAILABILITY = { shots: true, shipStats: true, boards: true, rating: true };
const NO_RATING_AVAILABILITY = { shots: true, shipStats: true, boards: true, rating: false };

function availability(overrides: Record<string, boolean> = {}) {
  return { ...FULL_AVAILABILITY, ...overrides };
}

const HISTORY_ITEMS = [
  {
    id: 'match-online-1',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FINISHED',
    result: 'win',
    opponent: { userId: 'opponent-1', displayName: 'Адмирал_Х' },
    finishedAt: '2026-12-29T14:32:00.000Z',
    startedAt: '2026-12-29T14:20:00.000Z',
    durationSec: 720,
    shots: 34,
    hits: 15,
    misses: 19,
    accuracy: 15 / 34,
    rating: { before: 1500, after: 1516, delta: 16 },
    dataAvailability: availability(),
  },
  {
    id: 'match-ai-medium-1',
    mode: 'AI',
    aiDifficulty: 'medium',
    status: 'FINISHED',
    result: 'win',
    opponent: { userId: null, displayName: 'computer' },
    finishedAt: '2026-12-29T12:10:00.000Z',
    startedAt: '2026-12-29T11:56:00.000Z',
    durationSec: 840,
    shots: 40,
    hits: 20,
    misses: 20,
    accuracy: 0.5,
    rating: null,
    dataAvailability: NO_RATING_AVAILABILITY,
  },
  {
    id: 'match-online-forfeit-1',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FORFEITED',
    result: 'loss',
    opponent: { userId: 'opponent-2', displayName: 'Морской_Волк' },
    finishedAt: '2026-12-28T21:47:00.000Z',
    startedAt: '2026-12-28T21:39:00.000Z',
    durationSec: 480,
    shots: 0,
    hits: 0,
    misses: 0,
    accuracy: null,
    rating: { before: 1516, after: 1501, delta: -15 },
    dataAvailability: availability(),
  },
  {
    id: 'match-ai-easy-1',
    mode: 'AI',
    aiDifficulty: 'easy',
    status: 'FINISHED',
    result: 'loss',
    opponent: { userId: null, displayName: 'computer' },
    finishedAt: '2026-12-28T18:05:00.000Z',
    startedAt: '2026-12-28T17:52:00.000Z',
    durationSec: 780,
    shots: 41,
    hits: 15,
    misses: 26,
    accuracy: 15 / 41,
    rating: null,
    dataAvailability: NO_RATING_AVAILABILITY,
  },
  {
    id: 'match-online-2',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FINISHED',
    result: 'win',
    opponent: { userId: 'opponent-3', displayName: 'Капитан_Немо' },
    finishedAt: '2026-12-28T11:20:00.000Z',
    startedAt: '2026-12-28T11:07:00.000Z',
    durationSec: 780,
    shots: 31,
    hits: 16,
    misses: 15,
    accuracy: 16 / 31,
    rating: { before: 1488, after: 1510, delta: 22 },
    dataAvailability: availability(),
  },
  {
    id: 'match-ai-hard-1',
    mode: 'AI',
    aiDifficulty: 'hard',
    status: 'FINISHED',
    result: 'win',
    opponent: { userId: null, displayName: 'computer' },
    finishedAt: '2026-12-27T19:02:00.000Z',
    startedAt: '2026-12-27T18:49:00.000Z',
    durationSec: 780,
    shots: 33,
    hits: 20,
    misses: 13,
    accuracy: 20 / 33,
    rating: null,
    dataAvailability: NO_RATING_AVAILABILITY,
  },
  {
    id: 'match-online-3',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FINISHED',
    result: 'loss',
    opponent: { userId: 'opponent-4', displayName: 'Боцман_Дальнего_Плавучего_Флота' },
    finishedAt: '2026-12-26T20:14:00.000Z',
    startedAt: '2026-12-26T19:59:00.000Z',
    durationSec: 900,
    shots: 38,
    hits: 14,
    misses: 24,
    accuracy: 14 / 38,
    rating: { before: 1504, after: 1486, delta: -18 },
    dataAvailability: availability(),
  },
  {
    id: 'match-online-forfeit-win-1',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FORFEITED',
    result: 'win',
    opponent: { userId: 'opponent-5', displayName: 'Гардемарин' },
    finishedAt: '2026-12-26T15:40:00.000Z',
    startedAt: '2026-12-26T15:35:00.000Z',
    durationSec: 300,
    shots: 12,
    hits: 5,
    misses: 7,
    accuracy: 5 / 12,
    rating: { before: 1486, after: 1498, delta: 12 },
    dataAvailability: availability(),
  },
];

const DEFAULT_LIST = {
  items: HISTORY_ITEMS,
  pagination: { page: 1, limit: 20, total: 128, totalPages: 7 },
};

const EMPTY_LIST = {
  items: [],
  pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
};

const OWN_SHIPS = [
  {
    id: 1,
    size: 4,
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ],
  },
  {
    id: 2,
    size: 3,
    cells: [
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  },
  {
    id: 3,
    size: 3,
    cells: [
      [4, 5],
      [4, 6],
      [4, 7],
    ],
  },
  {
    id: 4,
    size: 2,
    cells: [
      [0, 5],
      [0, 6],
    ],
  },
  {
    id: 5,
    size: 2,
    cells: [
      [2, 5],
      [2, 6],
    ],
  },
  {
    id: 6,
    size: 2,
    cells: [
      [6, 0],
      [6, 1],
    ],
  },
  { id: 7, size: 1, cells: [[8, 0]] },
  { id: 8, size: 1, cells: [[8, 2]] },
  { id: 9, size: 1, cells: [[8, 4]] },
  { id: 10, size: 1, cells: [[9, 8]] },
] as const;

function makeOwnBoard() {
  const shipByCoord = new Map<string, number>();
  const ships = OWN_SHIPS.map((ship) => ({
    id: ship.id,
    size: ship.size,
    sunk: ship.id === 10,
    cells: ship.cells.map(([x, y]) => {
      shipByCoord.set(`${x}:${y}`, ship.id);
      return { x, y };
    }),
  }));

  const cells: Array<{ x: number; y: number; state: string; shipId: number | null }> = [];
  for (let x = 0; x < 10; x += 1) {
    for (let y = 0; y < 10; y += 1) {
      const shipId = shipByCoord.get(`${x}:${y}`) ?? null;
      let state = 'empty';
      if (shipId === 10) {
        state = 'sunk';
      } else if ((x === 0 && (y === 1 || y === 2)) || (x === 2 && y === 0)) {
        state = 'hit';
      } else if (shipId === null && ((x === 1 && y === 1) || (x === 3 && y === 8) || (x === 7 && y === 5))) {
        state = 'miss';
      }
      cells.push({ x, y, state, shipId });
    }
  }

  return { version: 1, fieldSize: 10, cells, ships };
}

function makeOpponentProjectedBoard() {
  const cells: Array<{ x: number; y: number; state: string; shipId: number | null }> = [];
  const push = (x: number, y: number, state: string, shipId: number | null) => cells.push({ x, y, state, shipId });

  push(0, 2, 'sunk', 3);
  push(0, 3, 'sunk', 3);
  push(1, 2, 'sunk', 3);
  push(4, 4, 'sunk', 7);
  push(4, 5, 'sunk', 7);

  push(6, 1, 'hit', 4);
  push(7, 1, 'hit', 4);
  push(9, 9, 'hit', 8);

  const misses: Array<[number, number]> = [
    [0, 0],
    [0, 6],
    [1, 5],
    [2, 8],
    [3, 3],
    [3, 7],
    [5, 0],
    [5, 5],
    [6, 8],
    [7, 4],
    [8, 9],
    [9, 2],
  ];
  for (const [x, y] of misses) {
    push(x, y, 'miss', null);
  }

  return {
    version: 1,
    fieldSize: 10,
    cells,
    ships: [
      {
        id: 3,
        size: 3,
        sunk: true,
        cells: [
          { x: 0, y: 2 },
          { x: 0, y: 3 },
          { x: 1, y: 2 },
        ],
      },
      {
        id: 7,
        size: 2,
        sunk: true,
        cells: [
          { x: 4, y: 4 },
          { x: 4, y: 5 },
        ],
      },
    ],
  };
}

const ONLINE_DETAIL = {
  id: 'match-online-1',
  mode: 'ONLINE',
  aiDifficulty: null,
  status: 'FINISHED',
  result: 'win',
  finishedAt: '2026-12-29T14:32:00.000Z',
  startedAt: '2026-12-29T14:20:00.000Z',
  durationSec: 720,
  shots: 34,
  hits: 15,
  misses: 19,
  accuracy: 15 / 34,
  rating: { before: 1500, after: 1516, delta: 16 },
  dataAvailability: availability(),
  you: {
    userId: ONLINE_HOST.id,
    displayName: ONLINE_HOST.displayName,
    result: 'win',
    shots: 34,
    hits: 15,
    misses: 19,
    accuracy: 15 / 34,
    rating: { before: 1500, after: 1516, delta: 16 },
    shipStats: { '1': 3, '2': 2, '3': 1, '4': 0 },
    dataAvailability: availability(),
  },
  opponent: {
    userId: 'opponent-1',
    displayName: 'Адмирал_Х',
    result: 'loss',
    shots: 30,
    hits: 12,
    misses: 18,
    accuracy: 0.4,
    rating: { before: 1520, after: 1500, delta: -20 },
    shipStats: { '1': 2, '2': 2, '3': 1, '4': 1 },
    dataAvailability: availability(),
  },
  boards: { own: makeOwnBoard(), opponent: makeOpponentProjectedBoard() },
};

const AI_DETAIL = {
  ...ONLINE_DETAIL,
  id: 'match-ai-medium-1',
  mode: 'AI',
  aiDifficulty: 'medium',
  finishedAt: '2026-12-29T12:10:00.000Z',
  startedAt: '2026-12-29T11:56:00.000Z',
  durationSec: 840,
  shots: 40,
  hits: 20,
  misses: 20,
  accuracy: 0.5,
  rating: null,
  dataAvailability: NO_RATING_AVAILABILITY,
  you: {
    ...ONLINE_DETAIL.you,
    shots: 40,
    hits: 20,
    misses: 20,
    accuracy: 0.5,
    rating: null,
    dataAvailability: NO_RATING_AVAILABILITY,
  },
  opponent: {
    userId: null,
    displayName: 'computer',
    result: 'loss',
    shots: 29,
    hits: 13,
    misses: 16,
    accuracy: 13 / 29,
    rating: null,
    shipStats: { '1': 3, '2': 1, '3': 1, '4': 0 },
    dataAvailability: NO_RATING_AVAILABILITY,
  },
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

async function mockHistoryList(page: Page, result: unknown = DEFAULT_LIST): Promise<void> {
  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      await fulfillJson(route, 200, { success: true, data: result });
    },
  );
}

async function openHistory(page: Page): Promise<void> {
  await page.goto('/history');
  await expect(page.getByRole('heading', { name: 'История матчей' })).toBeVisible();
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

test('history overview desktop in light theme', async ({ page }) => {
  await mockHistoryList(page);
  await openHistory(page);

  const table = page.getByRole('table', { name: 'Список матчей' });
  await expect(table).toBeVisible();
  await expect(page.getByText('ИИ «Средне»')).toBeVisible();
  await expect(page.getByText('Сдача')).toHaveCount(2);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-overview.png', { fullPage: true });
});

test('history overview desktop in dark theme', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockHistoryList(page);
  await openHistory(page);

  await expect(page.getByRole('table', { name: 'Список матчей' })).toBeVisible();
  await expect(page.getByText('Всего матчей: 128')).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-overview-dark.png', { fullPage: true });
});

test('history online match detail with participants and both boards', async ({ page }) => {
  await mockHistoryList(page);
  await mockMatchDetail(page, ONLINE_DETAIL);
  await openHistory(page);

  await page.getByRole('button', { name: /Детали матча: Адмирал_Х/ }).click();

  await expect(page.getByRole('heading', { name: 'Детали матча' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ваше поле' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Поле соперника' })).toBeVisible();
  await expect(page.locator('.history__board .seabattle-field')).toHaveCount(2);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-detail-desktop.png', { fullPage: true });
});

test('history AI match detail with non-ranked labels and difficulty name', async ({ page }) => {
  await mockHistoryList(page);
  await mockMatchDetail(page, AI_DETAIL);
  await openHistory(page);

  await page.getByRole('button', { name: /Детали матча: ИИ «Средне»/ }).click();

  await expect(page.getByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
  await expect(page.getByText('Не начисляется')).toHaveCount(2);
  await expect(page.locator('.history__board .seabattle-field')).toHaveCount(2);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-ai-detail.png', { fullPage: true });
});

test('history loading state', async ({ page }) => {
  const gate = createGate();
  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await fulfillJson(route, 204, {});
        return;
      }
      await gate.promise;
      await fulfillJson(route, 200, { success: true, data: DEFAULT_LIST });
    },
  );
  await openHistory(page);

  const loading = page.getByRole('status').filter({ hasText: 'Загрузка истории матчей…' });
  await expect(loading).toBeVisible();

  try {
    await blurActiveElement(page);
    await expect(page).toHaveScreenshot('history-loading.png', { fullPage: true });
  } finally {
    gate.release();
  }
});

test('history filtered empty state with reset filters button', async ({ page }) => {
  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      const url = new URL(route.request().url());
      const result = url.searchParams.get('result') === 'loss' ? EMPTY_LIST : DEFAULT_LIST;
      await fulfillJson(route, 200, { success: true, data: result });
    },
  );
  await openHistory(page);
  await expect(page.getByRole('table', { name: 'Список матчей' })).toBeVisible();

  await page.getByRole('button', { name: 'Поражения' }).click();

  await expect(page.getByText('Матчей по выбранным фильтрам не найдено.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Сбросить фильтры' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-empty-filtered.png', { fullPage: true });
});

test('history error state with retry button', async ({ page }) => {
  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      await fulfillJson(route, 500, {
        success: false,
        status: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    },
  );
  await openHistory(page);

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible();

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-error.png', { fullPage: true });
});

test('history mobile cards at 360px fit viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await mockHistoryList(page);
  await openHistory(page);

  await expect(page.getByRole('list', { name: 'Список матчей' })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expectNoHorizontalOverflow(page, 360);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-mobile-360.png', { fullPage: true });
});

test('history mobile cards at 360px in dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.addInitScript(() => {
    window.localStorage.setItem('mb-theme', 'dark');
  });
  await mockHistoryList(page);
  await openHistory(page);

  await expect(page.getByRole('list', { name: 'Список матчей' })).toBeVisible();
  await expectNoHorizontalOverflow(page, 360);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-mobile-dark-360.png', { fullPage: true });
});

test('history mobile cards at 320px with long opponent name fit viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await mockHistoryList(page, {
    ...DEFAULT_LIST,
    items: [
      HISTORY_ITEMS[0],
      {
        ...HISTORY_ITEMS[2],
        id: 'match-long-name',
        opponent: { userId: 'opponent-long', displayName: 'ОченьДлинноеИмяСоперникаДляПроверкиПереносаСтроки' },
      },
    ],
    pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
  });
  await openHistory(page);

  await expect(page.getByRole('list', { name: 'Список матчей' })).toBeVisible();
  await expect(page.getByText('ОченьДлинноеИмяСоперникаДляПроверкиПереносаСтроки', { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page, 320);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-mobile-320.png', { fullPage: true });
});

test('history mobile detail at 360px stacks participants and boards without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await mockHistoryList(page);
  await mockMatchDetail(page, ONLINE_DETAIL);
  await openHistory(page);

  await page
    .getByRole('list', { name: 'Список матчей' })
    .getByRole('button', { name: /Детали матча: Адмирал_Х/ })
    .click();

  await expect(page.getByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
  await expect(page.locator('.history__board .seabattle-field')).toHaveCount(2);
  await expectNoHorizontalOverflow(page, 360);

  await blurActiveElement(page);
  await expect(page).toHaveScreenshot('history-detail-mobile-360.png', { fullPage: true });
});
