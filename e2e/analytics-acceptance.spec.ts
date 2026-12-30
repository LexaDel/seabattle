import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';
import path from 'node:path';

import { openHome } from './helpers';
import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';
import { mockExtendedStats, mockFriendsOverview } from './profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const LONG_OPPONENT_1 = 'ОченьДлинноеИмяКапитанаБезПробеловДляПроверкиВерстки1234';
const LONG_OPPONENT_2 = 'AnotherExtremelyLongPlayerDisplayNameWithoutSpaces0123456789';
const LONG_USER = {
  ...ONLINE_HOST,
  displayName: 'ОченьДлинноеИмяПользователяПрофиляБезПробеловДляТеста',
};

interface DataAvailabilityFixture {
  shots: boolean;
  shipStats: boolean;
  boards: boolean;
  rating: boolean;
}

interface RatingTripleFixture {
  before: number;
  after: number;
  delta: number;
}

interface MatchSummaryFixture {
  id: string;
  mode: 'ONLINE' | 'AI';
  aiDifficulty: 'easy' | 'medium' | 'hard' | null;
  status: 'FINISHED' | 'FORFEITED';
  result: 'win' | 'loss';
  opponent: { userId: string | null; displayName: string };
  finishedAt: string;
  startedAt: string | null;
  durationSec: number | null;
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: RatingTripleFixture | null;
  dataAvailability: DataAvailabilityFixture;
}

interface ParticipantBlockFixture {
  userId: string | null;
  displayName: string;
  result: 'win' | 'loss';
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: RatingTripleFixture | null;
  shipStats: { '1': number; '2': number; '3': number; '4': number } | null;
  dataAvailability: DataAvailabilityFixture;
}

interface BoardViewFixture {
  version: 1;
  fieldSize: number;
  cells: Array<{ x: number; y: number; state: 'empty' | 'miss' | 'hit' | 'sunk'; shipId: number | null }>;
  ships: Array<{ id: number; size: number; sunk: boolean; cells: Array<{ x: number; y: number }> }>;
}

interface MatchDetailFixture {
  id: string;
  mode: 'ONLINE' | 'AI';
  aiDifficulty: 'easy' | 'medium' | 'hard' | null;
  status: 'FINISHED' | 'FORFEITED';
  result: 'win' | 'loss';
  you: ParticipantBlockFixture;
  opponent: ParticipantBlockFixture;
  finishedAt: string;
  startedAt: string | null;
  durationSec: number | null;
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: RatingTripleFixture | null;
  dataAvailability: DataAvailabilityFixture;
  boards: { own: BoardViewFixture | null; opponent: BoardViewFixture | null };
}

interface RatingRowFixture {
  rank: number;
  userId: string;
  displayName: string;
  rating: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
}

interface RatingListResultFixture {
  items: RatingRowFixture[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  me: {
    ranked: boolean;
    rank: number | null;
    rating: number | null;
    wins: number;
    losses: number;
    matchesPlayed: number;
  };
}

interface HistoryMockControl {
  listUrls: string[];
  detailUrls: string[];
  failList: boolean;
  listGate: Promise<void> | null;
  foreignDetailId: string;
}

const FULL_AVAILABILITY: DataAvailabilityFixture = { shots: true, shipStats: true, boards: true, rating: true };

function makeParticipantFixture(overrides: Partial<ParticipantBlockFixture> = {}): ParticipantBlockFixture {
  return {
    userId: 'user-1',
    displayName: 'Alice',
    result: 'win',
    shots: 34,
    hits: 15,
    misses: 19,
    accuracy: 15 / 34,
    rating: { before: 1500, after: 1516, delta: 16 },
    shipStats: { '1': 4, '2': 3, '3': 2, '4': 1 },
    dataAvailability: FULL_AVAILABILITY,
    ...overrides,
  };
}

function buildHistoryDataset(): MatchSummaryFixture[] {
  return Array.from({ length: 45 }, (_, index) => {
    const result: 'win' | 'loss' = index % 3 === 0 ? 'loss' : 'win';
    const isAi = index % 15 === 7;
    const opponentName =
      index === 0
        ? LONG_OPPONENT_1
        : index === 1
          ? LONG_OPPONENT_2
          : index === 2
            ? 'ТочныйСоперник_77'
            : index === 3
              ? 'УдалённыйСоперник'
              : `Соперник ${index + 1}`;

    return {
      id: index === 3 ? 'match-foreign-404' : `accept-match-${index + 1}`,
      mode: isAi ? 'AI' : 'ONLINE',
      aiDifficulty: isAi ? 'medium' : null,
      status: index % 11 === 0 ? 'FORFEITED' : 'FINISHED',
      result,
      opponent: { userId: isAi ? null : `opp-${index + 1}`, displayName: isAi ? 'computer' : opponentName },
      finishedAt: new Date(Date.UTC(2026, 11, 20 - Math.floor(index / 3), 12, index % 60)).toISOString(),
      startedAt: new Date(Date.UTC(2026, 11, 20 - Math.floor(index / 3), 11, 48)).toISOString(),
      durationSec: 720,
      shots: index === 4 ? 12345 : index % 11 === 0 ? 0 : 34 + index,
      hits: index === 4 ? 6789 : index % 11 === 0 ? 0 : 15 + index,
      misses: index === 4 ? 5556 : index % 11 === 0 ? 0 : 19,
      accuracy: index === 4 ? 6789 / 12345 : index % 11 === 0 ? null : 0.44,
      rating: isAi
        ? null
        : { before: index === 4 ? 12000 : 1500, after: index === 4 ? 12340 : 1516, delta: index === 4 ? 340 : 16 },
      dataAvailability: FULL_AVAILABILITY,
    };
  });
}

function buildDetail(summary: MatchSummaryFixture): MatchDetailFixture {
  const ownCells: BoardViewFixture['cells'] = Array.from({ length: 100 }, (_, index) => {
    if (index < 4) {
      return { x: 0, y: index, state: 'empty', shipId: 1 };
    }
    if (index === 10) {
      return { x: 1, y: 0, state: 'hit', shipId: 2 };
    }
    if (index === 11) {
      return { x: 1, y: 1, state: 'miss', shipId: null };
    }
    if (index === 12) {
      return { x: 1, y: 2, state: 'sunk', shipId: 3 };
    }
    return { x: Math.floor(index / 10), y: index % 10, state: 'empty', shipId: null };
  });

  const opponentCells: BoardViewFixture['cells'] = [
    { x: 0, y: 0, state: 'sunk', shipId: 1 },
    { x: 1, y: 0, state: 'sunk', shipId: 1 },
    { x: 2, y: 0, state: 'sunk', shipId: 1 },
    { x: 3, y: 0, state: 'sunk', shipId: 1 },
    { x: 4, y: 0, state: 'sunk', shipId: 2 },
    { x: 5, y: 0, state: 'sunk', shipId: 2 },
    { x: 6, y: 0, state: 'sunk', shipId: 2 },
    { x: 5, y: 5, state: 'miss', shipId: null },
    { x: 6, y: 5, state: 'miss', shipId: null },
    { x: 7, y: 5, state: 'miss', shipId: null },
    { x: 8, y: 5, state: 'miss', shipId: null },
    { x: 9, y: 5, state: 'miss', shipId: null },
  ];

  return {
    id: summary.id,
    mode: summary.mode,
    aiDifficulty: summary.aiDifficulty,
    status: summary.status,
    result: summary.result,
    you: makeParticipantFixture({ result: summary.result, displayName: ONLINE_HOST.displayName }),
    opponent: makeParticipantFixture({
      userId: summary.opponent.userId ?? 'bot-user',
      displayName: summary.opponent.displayName,
      result: summary.result === 'win' ? 'loss' : 'win',
      shots: summary.shots === null ? null : 30,
      hits: summary.shots === null ? null : 12,
      misses: summary.shots === null ? null : 18,
      accuracy: summary.shots === null ? null : 12 / 30,
    }),
    finishedAt: summary.finishedAt,
    startedAt: summary.startedAt,
    durationSec: summary.durationSec,
    shots: summary.shots,
    hits: summary.hits,
    misses: summary.misses,
    accuracy: summary.accuracy,
    rating: summary.rating,
    dataAvailability: summary.dataAvailability,
    boards: {
      own: {
        version: 1,
        fieldSize: 10,
        cells: ownCells,
        ships: [
          { id: 1, size: 4, sunk: false, cells: Array.from({ length: 4 }, (_, i) => ({ x: 0, y: i })) },
          { id: 3, size: 1, sunk: true, cells: [{ x: 1, y: 2 }] },
        ],
      },
      opponent: {
        version: 1,
        fieldSize: 10,
        cells: opponentCells,
        ships: [
          { id: 1, size: 4, sunk: true, cells: Array.from({ length: 4 }, (_, i) => ({ x: i, y: 0 })) },
          { id: 2, size: 3, sunk: true, cells: Array.from({ length: 3 }, (_, i) => ({ x: 4 + i, y: 0 })) },
        ],
      },
    },
  };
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

async function mockHistoryBackend(page: Page): Promise<HistoryMockControl> {
  const dataset = buildHistoryDataset();
  const control: HistoryMockControl = {
    listUrls: [],
    detailUrls: [],
    failList: false,
    listGate: null,
    foreignDetailId: 'match-foreign-404',
  };

  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await fulfillJson(route, 200, {});
        return;
      }

      control.listUrls.push(route.request().url());
      if (control.listGate !== null) {
        await control.listGate;
      }
      if (control.failList) {
        await fulfillJson(route, 503, { success: false, status: 503, code: 'INTERNAL_ERROR', message: 'Unavailable' });
        return;
      }

      const params = new URL(route.request().url()).searchParams;
      const resultParam = params.get('result');
      const opponentParam = params.get('opponent');
      const pageParam = Math.max(1, Number(params.get('page') ?? '1'));
      const limit = Math.max(1, Number(params.get('limit') ?? '20'));

      const filtered = dataset.filter((item) => {
        if (resultParam === 'win' && item.result !== 'win') return false;
        if (resultParam === 'loss' && item.result !== 'loss') return false;
        if (opponentParam !== null && opponentParam !== '') {
          return item.opponent.displayName.toLowerCase() === opponentParam.trim().toLowerCase();
        }
        return true;
      });

      const total = filtered.length;
      const items = filtered.slice((pageParam - 1) * limit, pageParam * limit);

      await fulfillJson(route, 200, {
        success: true,
        data: {
          items,
          pagination: {
            page: pageParam,
            limit,
            total,
            totalPages: total === 0 ? 0 : Math.ceil(total / limit),
          },
        },
      });
    },
  );

  await page.route(
    (url) => url.pathname.startsWith('/api/v1/matches/') && url.pathname !== '/api/v1/matches/ai',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await fulfillJson(route, 200, {});
        return;
      }

      const pathname = new URL(route.request().url()).pathname;
      const matchId = decodeURIComponent(pathname.slice('/api/v1/matches/'.length));
      control.detailUrls.push(matchId);

      if (matchId === control.foreignDetailId) {
        await fulfillJson(route, 404, { success: false, status: 404, code: 'NOT_FOUND', message: 'Match not found' });
        return;
      }

      const summary = dataset.find((item) => item.id === matchId);
      if (summary === undefined) {
        await fulfillJson(route, 404, { success: false, status: 404, code: 'NOT_FOUND', message: 'Match not found' });
        return;
      }

      await fulfillJson(route, 200, { success: true, data: buildDetail(summary) });
    },
  );

  return control;
}

interface RatingMockControl {
  urls: string[];
  failList: boolean;
}

async function mockRatingBackend(
  page: Page,
  options: { longNames?: boolean; hugeNumbers?: boolean; meRank?: number | null } = {},
): Promise<RatingMockControl> {
  const totalPlayers = 120;
  const meRank = options.meRank === undefined ? 8 : options.meRank;
  const rows: RatingRowFixture[] = Array.from({ length: totalPlayers }, (_, index) => {
    const rank = index + 1;
    const isMe = rank === meRank;
    const displayName =
      options.longNames && rank <= 4
        ? `${LONG_OPPONENT_1}${rank}`
        : isMe
          ? ONLINE_HOST.displayName
          : rank <= 3
            ? ['Адмирал_Х', 'Морской_Волк', 'Капитан_Немо'][rank - 1]
            : `Игрок Рейтинга ${rank}`;
    const matchesPlayed = options.hugeNumbers ? 90000 + index : 100 + rank;
    const wins = Math.round(matchesPlayed * 0.62);

    return {
      rank,
      userId: isMe ? ONLINE_HOST.id : `rating-user-${rank}`,
      displayName,
      rating: options.hugeNumbers ? 98000 - index * 10 : 3100 - index * 8,
      wins,
      losses: matchesPlayed - wins,
      matchesPlayed,
    };
  });

  const meRow = meRank === null ? undefined : rows.find((row) => row.rank === meRank);
  const me =
    meRow === undefined
      ? { ranked: false, rank: null, rating: null, wins: 4, losses: 6, matchesPlayed: 10 }
      : {
          ranked: true,
          rank: meRow.rank,
          rating: meRow.rating,
          wins: meRow.wins,
          losses: meRow.losses,
          matchesPlayed: meRow.matchesPlayed,
        };

  const control: RatingMockControl = { urls: [], failList: false };

  await page.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await fulfillJson(route, 200, {});
        return;
      }

      control.urls.push(route.request().url());
      if (control.failList) {
        await fulfillJson(route, 503, { success: false, status: 503, code: 'INTERNAL_ERROR', message: 'Unavailable' });
        return;
      }

      const params = new URL(route.request().url()).searchParams;
      const pageParam = Math.max(1, Number(params.get('page') ?? '1'));
      const limit = Math.max(1, Number(params.get('limit') ?? '100'));
      const data: RatingListResultFixture = {
        items: rows.slice((pageParam - 1) * limit, pageParam * limit),
        pagination: {
          page: pageParam,
          limit,
          total: totalPlayers,
          totalPages: Math.ceil(totalPlayers / limit),
        },
        me,
      };
      await fulfillJson(route, 200, { success: true, data });
    },
  );

  return control;
}

const EXTENDED_FIXTURE = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [
    { date: '2026-12-15', count: 4 },
    { date: '2026-12-16', count: 6 },
    { date: '2026-12-17', count: 8 },
  ],
  shipsSunk: { '1': 24, '2': 18, '3': 7, '4': 3 },
  previousPeriod: null,
};

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `horizontal overflow: scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth);
}

interface AxeViolationSummary {
  id: string;
  impact: string | null;
  help: string;
  targets: string[];
}

async function runAxe(page: Page, rootSelector?: string): Promise<AxeViolationSummary[]> {
  const hasAxe = await page.evaluate(() => Boolean((window as unknown as { axe?: unknown }).axe));
  if (!hasAxe) {
    await page.addScriptTag({ path: path.resolve(process.cwd(), 'node_modules/axe-core/axe.min.js') });
  }

  return page.evaluate(async (selector) => {
    const axe = (
      window as unknown as {
        axe: {
          run: (
            context: Element | Document,
            options?: { resultTypes: string[]; runOnly?: { type: string; values: string[] } },
          ) => Promise<{
            violations: Array<{
              id: string;
              impact: string | null;
              help: string;
              nodes: Array<{ target: Array<string | string[]> }>;
            }>;
          }>;
        };
      }
    ).axe;

    const context = selector === undefined ? document : (document.querySelector(selector) as Element);
    const results = await axe.run(context, {
      resultTypes: ['violations'],
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'],
      },
    });
    return results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.map((node) => node.target.flat().join(' ')),
    }));
  }, rootSelector);
}

async function expectNoAxeViolations(page: Page, rootSelector?: string): Promise<void> {
  const violations = await runAxe(page, rootSelector);
  const report = violations.map((v) => `${v.id} (${v.impact}): ${v.help} -> ${v.targets.join(' | ')}`).join('\n');
  expect(report, `axe violations found:\n${report}`).toBe('');
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem('mb-theme', value);
  }, theme);
}

function isPrivateAnalyticsUrl(rawUrl: string): boolean {
  const pathname = new URL(rawUrl).pathname;
  return (
    pathname === '/api/v1/matches' ||
    pathname.startsWith('/api/v1/matches/') ||
    pathname === '/api/v1/rating' ||
    pathname === '/api/v1/auth/me/stats/extended'
  );
}

test('stage 5 item 1: profile, history and rating have no horizontal overflow at 1440/1280/1024/768/360/320 px', async ({
  page,
}) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  await mockHistoryBackend(page);
  await mockRatingBackend(page);

  const cases = [
    {
      url: '/profile',
      marker: () => page.locator('.extended-stats-kpi .stat-card__value').first().filter({ hasText: '18' }),
    },
    { url: '/history', marker: () => page.getByText(/Всего матчей: 45/) },
    { url: '/rating', marker: () => page.getByText(/Игроков в рейтинге: 120/) },
    { url: '/', marker: () => page.getByRole('button', { name: /Против компьютера/ }) },
  ];

  for (const item of cases) {
    await page.goto(item.url);
    await expect(item.marker()).toBeVisible();

    for (const width of [1440, 1280, 1024, 768, 360, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(item.marker()).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
  }
});

test('stage 5 item 2: dashboard layouts at 1200px keep panels and KPI cards non-overlapping', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  await mockHistoryBackend(page);
  await mockRatingBackend(page);

  await page.goto('/profile');
  const region = page.getByRole('region', { name: 'Расширенная статистика' });
  await expect(region.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');

  const layout = await page.evaluate(() => {
    const kpiRects = Array.from(document.querySelectorAll('.extended-stats-kpi .stat-card')).map((node) =>
      node.getBoundingClientRect().toJSON(),
    );
    const section = document.querySelector('.extended-stats-content')?.getBoundingClientRect();
    return { kpiRects, section: section?.toJSON() ?? null };
  });

  expect(layout.kpiRects).toHaveLength(4);
  expect(layout.section).not.toBeNull();
  for (let i = 0; i < layout.kpiRects.length; i += 1) {
    for (let j = i + 1; j < layout.kpiRects.length; j += 1) {
      const a = layout.kpiRects[i];
      const b = layout.kpiRects[j];
      const overlaps = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlaps).toBe(false);
    }
    expect(layout.kpiRects[i].right).toBeLessThanOrEqual(1200);
  }
  await expectNoHorizontalOverflow(page);

  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/');
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  const dashboardCards = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('main button, main a')).filter((el) => {
      const text = el.textContent ?? '';
      return text.includes('Против компьютера') || text.includes('Онлайн');
    });
    return buttons.slice(0, 6).map((el) => el.getBoundingClientRect().toJSON());
  });
  for (const card of dashboardCards) {
    expect(card.left).toBeGreaterThanOrEqual(0);
    expect(card.right).toBeLessThanOrEqual(1201);
  }
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: 'test-results/stage5-home-dashboard-1200.png', fullPage: true });
});

test('stage 5 items 3-4: filters, pagination, tables and charts work at 768px and browser zoom 200%', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  const history = await mockHistoryBackend(page);
  await mockRatingBackend(page);

  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();

  const lossButton = page.getByRole('button', { name: 'Поражения' });
  await lossButton.click();
  await expect(lossButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/history$/);
  await expect.poll(() => history.listUrls.some((u) => new URL(u).searchParams.get('result') === 'loss')).toBe(true);
  await expect(page.getByText(/Всего матчей: 15/)).toBeVisible();

  await page.getByRole('button', { name: 'Все', exact: true }).click();
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();

  await expectNoAxeViolations(page, 'main');

  const nav = page.getByRole('navigation', { name: 'Страницы истории матчей' });
  await nav.getByRole('button', { name: 'Страница 2' }).click();
  await expect.poll(() => history.listUrls.some((u) => new URL(u).searchParams.get('page') === '2')).toBe(true);
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Open details at 768px and verify dialog fits viewport and Escape restores focus.
  const detailsTrigger = page.getByRole('button', { name: /Детали матча/ }).first();
  await detailsTrigger.click();
  const dialog = page.getByRole('dialog', { name: 'Детали матча' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.seabattle-field')).toHaveCount(2);
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  if (dialogBox !== null) {
    expect(dialogBox.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(769);
    expect(dialogBox.y).toBeGreaterThanOrEqual(0);
    expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(901);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(detailsTrigger).toBeFocused();

  // Charts at 768px: visible bars, keyboard tooltip inside viewport, table toggles, ring and ship bars.
  await page.goto('/profile');
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');
  const barChartGroup = page.getByRole('group', { name: 'Матчи по дням' });
  await expect(barChartGroup).toBeVisible();
  await barChartGroup.locator('.ui-bar-chart__bar').first().focus();
  await expect(barChartGroup.locator('.ui-bar-chart__tooltip').first()).toBeVisible();
  const tooltipBox = await barChartGroup.locator('.ui-bar-chart__tooltip').first().boundingBox();
  expect(tooltipBox).not.toBeNull();
  if (tooltipBox !== null) {
    expect(tooltipBox.x).toBeGreaterThanOrEqual(0);
    expect(tooltipBox.x + tooltipBox.width).toBeLessThanOrEqual(769);
  }
  await page.keyboard.press('Escape');
  await expect(barChartGroup.locator('.ui-bar-chart__tooltip').first()).toBeHidden();
  await expectNoHorizontalOverflow(page);

  await page.locator('.win-rate-ring-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();
  await expect(page.locator('.ui-win-rate-ring__table-viewport')).toBeVisible();
  await page.locator('.matches-by-day-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();
  await expect(page.locator('.ui-bar-chart__table-viewport')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('.ships-sunk-chart').getByRole('progressbar')).toHaveCount(4);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/stage5-stats-768-tables-open.png', fullPage: true });

  // Rating pagination at 768px.
  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  await page.screenshot({ path: 'test-results/stage5-rating-768.png', fullPage: true });
  const ratingNav = page.getByRole('navigation', { name: 'Страницы рейтинга' });
  await ratingNav.getByRole('button', { name: 'Страница 2' }).click();
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Browser zoom 200%: 1280 physical px -> 640 CSS px layout viewport (DPR 2).
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 640,
    height: 500,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(641);

  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Победы' }).click();
  await expect(page.getByRole('button', { name: 'Победы' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/Всего матчей: 30/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/profile');
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');
  await expectNoHorizontalOverflow(page);

  await page.locator('.matches-by-day-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();
  await expect(page.locator('.ui-bar-chart__table-viewport')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // 1440 physical px at 200% = 720 CSS px.
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 720,
    height: 540,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(721);
  await expectNoHorizontalOverflow(page);
});

test('stage 5 item 5: long usernames and large numeric values do not overflow viewport or KPI cards', async ({
  page,
}) => {
  await seedOnlineUser(page, LONG_USER);
  await mockFriendsOverview(page);
  await mockExtendedStats(page, {
    ...EXTENDED_FIXTURE,
    matches: 1000000,
    wins: 600000,
    losses: 400000,
    bestStreak: { result: 'win', length: 12345 },
    matchesByDay: Array.from({ length: 30 }, (_, index) => ({
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      count: 1000 + index * 37,
    })),
    shipsSunk: { '1': 5000, '2': 3000, '3': 2000, '4': 1000 },
  });
  await mockHistoryBackend(page);
  await mockRatingBackend(page, { longNames: true, hugeNumbers: true });

  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 900 });

    await page.goto('/profile');
    await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText(/1\s?000\s?000/);
    const nameDd = page.locator('.profile-screen-name dd');
    await expect(nameDd).toHaveText(LONG_USER.displayName);
    await expect(nameDd).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const bars = page.getByRole('group', { name: 'Матчи по дням' }).locator('button.ui-bar-chart__bar');
    await expect(bars).toHaveCount(30);
    await bars.nth(26).hover();
    const openTooltip = bars.nth(26).locator('.ui-bar-chart__tooltip');
    await expect(openTooltip).toBeVisible();
    const tipBox = await openTooltip.boundingBox();
    expect(tipBox).not.toBeNull();
    if (tipBox !== null) {
      expect(tipBox.x).toBeGreaterThanOrEqual(0);
      expect(tipBox.x + tipBox.width).toBeLessThanOrEqual(width);
    }
    await expectNoHorizontalOverflow(page);
    await page.mouse.move(0, 0);

    const clippedProfile = await page.evaluate(() => {
      const dd = document.querySelector('.profile-screen-name dd');
      if (dd === null) return true;
      const rect = dd.getBoundingClientRect();
      return rect.right > window.innerWidth + 1 || dd.scrollWidth > dd.clientWidth + 1;
    });
    expect(clippedProfile).toBe(false);

    if (width === 360) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: 'test-results/stage5-profile-long-values-360.png', fullPage: true });
    }

    const overflowedValues = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.stat-card')).some((card) => {
        const value = card.querySelector('.stat-card__value');
        if (value === null) return false;
        const cr = card.getBoundingClientRect();
        const vr = value.getBoundingClientRect();
        return (
          vr.right > cr.right + 1 ||
          vr.left < cr.left - 1 ||
          (value as HTMLElement).scrollWidth > (value as HTMLElement).clientWidth + 1
        );
      });
    });
    expect(overflowedValues).toBe(false);

    await page.goto('/history');
    await expect(page.getByText(LONG_OPPONENT_1).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    if (width === 320) {
      await page.screenshot({ path: 'test-results/stage5-history-long-names-320.png', fullPage: true });
    }

    await page.goto('/rating');
    await expect(page.getByText(new RegExp(`^${LONG_OPPONENT_1.slice(0, 30)}`)).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
});

test('stage 5 item 6: Tab sequence, focus-visible outlines, labels, alerts and navigation roles', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  const history = await mockHistoryBackend(page);
  await mockRatingBackend(page);

  await page.goto('/profile');
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');

  const nav = page.getByRole('navigation', { name: 'Основная навигация' });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('link', { name: 'История' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Рейтинг' })).toBeVisible();

  // Tab from browser chrome into page shows visible focus outline and follows header order.
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.keyboard.press('Tab');
  const firstFocused = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const style = el ? window.getComputedStyle(el) : null;
    return {
      tag: el?.tagName ?? '',
      outlineStyle: style?.outlineStyle ?? '',
      outlineWidth: Number.parseFloat(style?.outlineWidth ?? '0'),
      text: (el?.getAttribute('aria-label') ?? el?.textContent ?? '').trim(),
    };
  });
  expect(firstFocused.tag).toBe('A');
  expect(firstFocused.outlineStyle).toBe('solid');
  expect(firstFocused.outlineWidth).toBeGreaterThanOrEqual(2);

  // Tablist ARIA wiring and keyboard arrow navigation between tabs.
  const tablist = page.getByRole('tablist', { name: 'Разделы профиля' });
  await expect(tablist).toBeVisible();
  const statsTab = tablist.getByRole('tab', { name: 'Статистика' });
  const friendsTab = tablist.getByRole('tab', { name: 'Друзья' });
  await expect(statsTab).toHaveAttribute('aria-selected', 'true');
  await expect(statsTab).toHaveAttribute('aria-controls', /.+/);
  await statsTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(friendsTab).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/tab=friends/);
  await page.keyboard.press('ArrowLeft');
  await expect(statsTab).toHaveAttribute('aria-selected', 'true');

  // History: input label association, role=status on loading and role=alert on error, pagination navigation role.
  let releaseList!: () => void;
  history.listGate = new Promise<void>((resolve) => {
    releaseList = resolve;
  });
  await page.goto('/history');
  const searchInput = page.getByLabel('Поиск по сопернику');
  await expect(searchInput).toBeVisible();
  const hasLabel = await searchInput.evaluate((el) => (el as HTMLInputElement).labels?.length ?? 0);
  expect(hasLabel).toBeGreaterThan(0);

  await expect(page.getByRole('status')).toBeVisible();
  releaseList();
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Страницы истории матчей' })).toBeVisible();
  await expect(page.getByRole('group', { name: /фильтр/i }).first()).toBeVisible();

  history.failList = true;
  await page.getByRole('button', { name: 'Поражения' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  history.failList = false;
  await page.getByRole('alert').getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByText(/Всего матчей: 15/)).toBeVisible();

  // Match details dialog ARIA and focus restore after Escape.
  const trigger = page.getByRole('button', { name: /Детали матча/ }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Детали матча' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(dialog).toHaveAttribute('aria-labelledby', /.+/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  // Rating pagination navigation role and aria-current.
  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  const ratingNav = page.getByRole('navigation', { name: 'Страницы рейтинга' });
  await ratingNav.getByRole('button', { name: 'Страница 2' }).click();
  await expect(ratingNav.getByRole('button', { name: 'Страница 2' })).toHaveAttribute('aria-current', 'page');
});

test('stage 5 item 6: axe accessibility checks pass on profile stats, history (list and modal) and rating', async ({
  page,
}) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  await mockHistoryBackend(page);
  await mockRatingBackend(page);

  await page.goto('/profile');
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');
  await expectNoAxeViolations(page, 'main');

  await page.locator('.win-rate-ring-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();
  await expectNoAxeViolations(page, 'main');

  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expectNoAxeViolations(page, 'main');

  await page
    .getByRole('button', { name: /Детали матча/ })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Детали матча' })).toBeVisible();
  await expect(page.getByRole('dialog').locator('.seabattle-field')).toHaveCount(2);
  await expectNoAxeViolations(page, '[role="dialog"]');
  await page.keyboard.press('Escape');

  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  await expectNoAxeViolations(page, 'main');
});

test('stage 5 item 7: all charts expose text/table alternatives and no meaning is color-only', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  await mockRatingBackend(page);

  await page.goto('/profile');
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');

  // Daily bars: accessible group name, per-bar text labels on buttons, sr-only table rows for every bar.
  const chartGroup = page.getByRole('group', { name: 'Матчи по дням' });
  await expect(chartGroup).toBeVisible();
  const barButtons = page.locator('button.ui-bar-chart__bar');
  await expect(barButtons).toHaveCount(3);
  for (const label of await barButtons.evaluateAll((bars) => bars.map((b) => b.getAttribute('aria-label') ?? ''))) {
    expect(label).toContain('Матчи:');
  }
  const barTable = page.locator('.matches-by-day-chart table');
  await expect(barTable.locator('tbody tr')).toHaveCount(3);

  // Ring: center numeric text + text labels on legend items (meaning never conveyed by colored dots alone).
  await expect(page.locator('.ui-win-rate-ring__big')).toHaveText(/^61\s*%$/);
  const legendTexts = await page.locator('.ui-win-rate-ring__legend-item').allInnerTexts();
  expect(legendTexts).toEqual(['Победы — 11', 'Поражения — 7']);
  const ringTable = page.locator('.win-rate-ring-chart table');
  await expect(ringTable.locator('th[scope="row"]')).toHaveText(['винрейт', 'Победы', 'Поражения']);

  // Ships: visible text label and numeric value in every row plus aria-valuetext on bars.
  const shipRows = page.locator('.ships-sunk-chart .ships-sunk-chart__row');
  await expect(shipRows).toHaveCount(4);
  for (const row of await shipRows.all()) {
    await expect(row.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /Потоплено кораблей: \d+/);
  }

  // History results use text badges (Победа/Поражение/Сдача) and rating deltas with explicit +/- sign.
  await mockHistoryBackend(page);
  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expect(page.getByText('Сдача').first()).toBeVisible();
  await expect(page.getByText('+16').first()).toBeVisible();

  // Rating uses medal/text rank numbers and textual badges, not color alone.
  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
  await expect(page.getByText('Вы').first()).toBeVisible();
});

test('stage 5 item 8: both light/dark themes pass axe (incl. color contrast) and prefers-reduced-motion keeps controls working', async ({
  page,
}) => {
  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    await seedOnlineUser(page, ONLINE_HOST);
    await mockFriendsOverview(page);
    await mockExtendedStats(page);
    await mockHistoryBackend(page);
    await mockRatingBackend(page);

    await page.goto('/profile');
    await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expectNoHorizontalOverflow(page);
    await expectNoAxeViolations(page, 'main');

    await page.goto('/history');
    await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expectNoAxeViolations(page, 'main');

    await page.goto('/rating');
    await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expectNoAxeViolations(page, 'main');
  }

  // Reduced motion: transitions minimized and interactions remain functional.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/profile');
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');

  const motionMs = await page.evaluate(() => {
    const bar = document.querySelector('.ui-bar-chart__bar');
    const fill = document.querySelector('.ui-progress__fill');
    const rawDurations = [
      bar ? window.getComputedStyle(bar).transitionDuration : '',
      fill ? window.getComputedStyle(fill).transitionDuration : '',
    ];
    return rawDurations.map((raw) =>
      raw.trim().endsWith('ms')
        ? Number.parseFloat(raw)
        : raw.trim().endsWith('s')
          ? Number.parseFloat(raw) * 1000
          : Number.parseFloat(raw) || 0,
    );
  });
  for (const value of motionMs) {
    expect(value).toBeLessThanOrEqual(0.05);
  }

  // Chart table toggle and tabs still work under reduced motion.
  await page.locator('.matches-by-day-chart').getByRole('button', { name: 'Показать данные таблицей' }).click();
  await expect(page.locator('.ui-bar-chart__table-viewport')).toBeVisible();

  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await page.getByRole('button', { name: 'Поражения' }).click();
  await expect(page.getByText(/Всего матчей: 15/)).toBeVisible();
});

test('stage 5 item 9: history works on real, empty, filtered-empty and error API responses with retry', async ({
  page,
}) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  const history = await mockHistoryBackend(page);

  // Real response.
  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();

  // Result filter + exact opponent search + filtered-empty state + reset button.
  await page.getByRole('button', { name: 'Поражения' }).click();
  await expect(page.getByText(/Всего матчей: 15/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Поражения' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Все', exact: true }).click();
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();

  const search = page.getByLabel('Поиск по сопернику');
  await search.fill('точныйсоперник_77');
  await expect(page.getByText(/Всего матчей: 1/)).toBeVisible();
  await expect(page.getByText('ТочныйСоперник_77')).toBeVisible();

  await search.fill('Точный');
  await expect(page.getByText('Матчей по выбранным фильтрам не найдено.')).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();
  await expect(search).toHaveValue('');

  // Filtered empty with zero results via pagination beyond totalPages or result+opponent combination.
  await page.getByRole('button', { name: 'Поражения' }).click();
  await search.fill(LONG_OPPONENT_2);
  await expect(page.getByText('Матчей по выбранным фильтрам не найдено.')).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();

  // Error + retry recovery on list.
  history.failList = true;
  await page.getByRole('button', { name: 'Победы' }).click();
  const listAlert = page.getByRole('alert');
  await expect(listAlert).toBeVisible();
  await expect(listAlert).toContainText('Не удалось загрузить историю');
  history.failList = false;
  await listAlert.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByText(/Всего матчей: 30/)).toBeVisible();

  // Empty history response (unfiltered).
  const emptyPage = await page.context().newPage();
  await seedOnlineUser(emptyPage, ONLINE_HOST);
  await mockFriendsOverview(emptyPage);
  await emptyPage.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      await fulfillJson(route, 200, {
        success: true,
        data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } },
      });
    },
  );
  await emptyPage.goto('/history');
  await expect(emptyPage.getByText('Сыгранных матчей пока нет.')).toBeVisible();
  await expect(emptyPage.getByText('Матчей по выбранным фильтрам не найдено.')).toHaveCount(0);
  await emptyPage.close();

  // Legacy /stats path redirects cleanly to home dashboard without error states or broken UI.
  await page.goto('/stats');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
});

test('stage 5 item 10: deep links and F5 reload work on /history, /rating, /profile tabs and /stats redirects cleanly', async ({
  page,
}) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockExtendedStats(page);
  await mockHistoryBackend(page);
  await mockRatingBackend(page);

  const targets = [
    { url: '/history', expected: /\/history$/, marker: () => page.getByText(/Всего матчей: 45/) },
    { url: '/rating', expected: /\/rating$/, marker: () => page.getByText(/Игроков в рейтинге: 120/) },
    {
      url: '/profile',
      expected: /\/profile$/,
      marker: () => page.locator('.extended-stats-kpi .stat-card__value').first(),
    },
    {
      url: '/profile?tab=friends',
      expected: /\/profile\?tab=friends$/,
      marker: () => page.getByRole('heading', { name: 'Видимость' }),
    },
  ];

  for (const target of targets) {
    await page.goto(target.url);
    await expect(target.marker()).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(target.expected);
    await expect(target.marker()).toBeVisible();
  }

  await page.goto('/stats');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
});

test('stage 5 item 11: guests and unverified users cannot open private routes and no private API calls are sent', async ({
  page,
}) => {
  const privateRequests: string[] = [];
  page.on('request', (request) => {
    if (isPrivateAnalyticsUrl(request.url())) {
      privateRequests.push(request.url());
    }
  });

  // Guest.
  await openHome(page);
  for (const routePath of ['/history', '/rating', '/profile']) {
    await page.goto(routePath);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  }
  expect(privateRequests).toEqual([]);

  // Unverified email user.
  const unverified = { ...ONLINE_HOST, id: 'user-unverified-2', emailVerified: false };
  await seedOnlineUser(page, unverified);
  for (const routePath of ['/history', '/rating', '/profile']) {
    await page.goto(routePath);
    await expect(page).toHaveURL(/\/$/);
  }
  expect(privateRequests).toEqual([]);
});

test('stage 5 item 11: match details show only revealed opponent cells and never leak boards on 404 non-participant response', async ({
  page,
}) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockHistoryBackend(page);

  await page.goto('/history');
  await expect(page.getByText(/Всего матчей: 45/)).toBeVisible();

  // Pick the first non-forfeit row with full data ('Адмирал_Х' or a regular row with Соперник 5). Use a row with normal data.
  const detailsTrigger = page
    .locator('tr')
    .filter({ hasText: 'Соперник 5' })
    .getByRole('button', { name: /Детали матча/ });
  await detailsTrigger.click();

  const dialog = page.getByRole('dialog', { name: 'Детали матча' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.seabattle-field')).toHaveCount(2);

  const ownBoard = dialog.locator('.history__board').filter({ hasText: 'Ваше поле' });
  const opponentBoard = dialog.locator('.history__board').filter({ hasText: 'Поле соперника' });

  // Opponent board: 10x10 grid cells exist, no intact ship cells, exactly 12 revealed cells (7 sunk + 5 miss).
  await expect(opponentBoard.locator('.cell')).toHaveCount(100);
  await expect(opponentBoard.locator('.cell.ship')).toHaveCount(0);
  await expect(opponentBoard.locator('.cell.sunk')).toHaveCount(7);
  await expect(opponentBoard.locator('.cell.miss')).toHaveCount(5);
  await expect(opponentBoard.locator('.cell.hit')).toHaveCount(0);
  await expect(opponentBoard.locator('.cell.empty')).toHaveCount(88);

  // Own board shows own surviving ships (allowed for own field).
  await expect(ownBoard.locator('.cell.ship')).toHaveCount(4);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(detailsTrigger).toBeFocused();

  // Non-participant / foreign match detail returns 404 -> safe alert, no fields or opponent stats rendered.
  const foreignRow = page.locator('tr').filter({ hasText: 'УдалённыйСоперник' });
  await foreignRow.getByRole('button', { name: /Детали матча/ }).click();
  await expect(dialog).toBeVisible();
  const alert = dialog.getByRole('alert');
  await expect(alert).toContainText('Матч не найден или недоступен.');
  await expect(alert.getByRole('button', { name: 'Повторить' })).toBeVisible();
  await expect(dialog.locator('.seabattle-field')).toHaveCount(0);
  await expect(dialog.getByRole('heading', { name: 'Показатели игроков' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('stage 5 item 9: profile extended stats and rating handle real, empty, loading, error and retry API responses', async ({
  page,
}) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockFriendsOverview(page);
  await mockHistoryBackend(page);

  // Profile: loading -> error -> retry -> real data.
  let releaseStats!: () => void;
  let statsGate: Promise<void> | null = new Promise<void>((resolve) => {
    releaseStats = resolve;
  });
  let failStats = true;
  await page.route(
    (url) => url.pathname === '/api/v1/auth/me/stats/extended',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await fulfillJson(route, 200, {});
        return;
      }
      if (statsGate !== null) {
        await statsGate;
      }
      if (failStats) {
        await fulfillJson(route, 503, { success: false, status: 503, code: 'INTERNAL_ERROR', message: 'Unavailable' });
        return;
      }
      await fulfillJson(route, 200, { success: true, data: EXTENDED_FIXTURE });
    },
  );

  await page.goto('/profile');
  await expect(page.getByRole('status').filter({ hasText: 'Загрузка статистики' })).toBeVisible();
  releaseStats();
  statsGate = null;
  const statsAlert = page.getByRole('alert');
  await expect(statsAlert).toBeVisible();
  await expect(page.locator('.extended-stats-kpi')).toHaveCount(0);
  failStats = false;
  await statsAlert.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');

  // Profile: empty response (matches: 0) shows empty card and CTA navigates to /online (not fake zero charts).
  await mockExtendedStats(page, {
    matches: 0,
    wins: 0,
    losses: 0,
    winRate: null,
    avgAccuracy: null,
    currentStreak: null,
    bestStreak: null,
    matchesByDay: [],
    shipsSunk: { '1': 0, '2': 0, '3': 0, '4': 0 },
    previousPeriod: null,
  });
  await page.reload();
  await expect(page.getByText(/Пока нет матчей для расширенной статистики/)).toBeVisible();
  await expect(page.locator('.extended-stats-kpi')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Играть онлайн' })).toBeVisible();

  // Rating: real -> filtered page -> empty -> error -> retry -> real.
  const rating = await mockRatingBackend(page);
  await page.goto('/rating');
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();

  rating.failList = true;
  const ratingNav = page.getByRole('navigation', { name: 'Страницы рейтинга' });
  await ratingNav.getByRole('button', { name: 'Страница 2' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  rating.failList = false;
  await page.getByRole('alert').getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText(/Игроков в рейтинге: 120/)).toBeVisible();

  const emptyRatingPage = await page.context().newPage();
  await seedOnlineUser(emptyRatingPage, ONLINE_HOST);
  await mockFriendsOverview(emptyRatingPage);
  await emptyRatingPage.route(
    (url) => url.pathname === '/api/v1/rating',
    async (route: Route) => {
      await fulfillJson(route, 200, {
        success: true,
        data: {
          items: [],
          pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
          me: { ranked: false, rank: null, rating: null, wins: 0, losses: 0, matchesPlayed: 0 },
        },
      });
    },
  );
  await emptyRatingPage.goto('/rating');
  await expect(emptyRatingPage.getByText(/В рейтинге пока нет игроков/)).toBeVisible();
  await expect(emptyRatingPage.getByRole('alert')).toHaveCount(0);
  await emptyRatingPage.close();
});
