import type { Page, Route } from '@playwright/test';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const EMPTY_FRIENDS_OVERVIEW = {
  friends: [],
  incoming: [],
  outgoing: [],
};

const AVAILABILITY = {
  shots: true,
  shipStats: true,
  boards: true,
  rating: true,
};

const EMPTY_BOARD = {
  version: 1,
  fieldSize: 10,
  cells: [],
  ships: [],
};

const MATCH_HISTORY_RESULT = {
  items: [
    {
      id: 'match-1',
      mode: 'ONLINE',
      aiDifficulty: null,
      status: 'FINISHED',
      result: 'win',
      opponent: { userId: 'opponent-1', displayName: 'Адмирал_Х' },
      finishedAt: '2026-12-17T14:32:00.000Z',
      startedAt: '2026-12-17T14:20:00.000Z',
      durationSec: 720,
      shots: 34,
      hits: 15,
      misses: 19,
      accuracy: 15 / 34,
      rating: { before: 1500, after: 1516, delta: 16 },
      dataAvailability: AVAILABILITY,
    },
  ],
  pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

const MATCH_DETAIL = {
  id: 'match-1',
  mode: 'ONLINE',
  aiDifficulty: null,
  status: 'FINISHED',
  result: 'win',
  finishedAt: '2026-12-17T14:32:00.000Z',
  startedAt: '2026-12-17T14:20:00.000Z',
  durationSec: 720,
  shots: 34,
  hits: 15,
  misses: 19,
  accuracy: 15 / 34,
  rating: { before: 1500, after: 1516, delta: 16 },
  dataAvailability: AVAILABILITY,
  you: {
    userId: 'user-1',
    displayName: 'Alice',
    result: 'win',
    shots: 34,
    hits: 15,
    misses: 19,
    accuracy: 15 / 34,
    rating: { before: 1500, after: 1516, delta: 16 },
    shipStats: { '1': 4, '2': 3, '3': 2, '4': 1 },
    dataAvailability: AVAILABILITY,
  },
  opponent: {
    userId: 'opponent-1',
    displayName: 'Адмирал_Х',
    result: 'loss',
    shots: 30,
    hits: 12,
    misses: 18,
    accuracy: 12 / 30,
    rating: { before: 1520, after: 1500, delta: -20 },
    shipStats: { '1': 3, '2': 2, '3': 1, '4': 0 },
    dataAvailability: AVAILABILITY,
  },
  boards: {
    own: EMPTY_BOARD,
    opponent: EMPTY_BOARD,
  },
};

export const EXTENDED_STATS_RESULT = {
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

function isExtendedStatsUrl(url: URL): boolean {
  return url.pathname === '/api/v1/auth/me/stats/extended';
}

function isMatchListUrl(url: URL): boolean {
  return url.pathname === '/api/v1/matches';
}

function isMatchDetailUrl(url: URL): boolean {
  return url.pathname.startsWith('/api/v1/matches/');
}

async function fulfillJson(route: Route, data: unknown): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }

  await route.fulfill({
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data }),
  });
}

export async function mockProfileStats(page: Page, stats = { wins: 7, losses: 3 }): Promise<void> {
  await page.route('http://localhost:3001/api/v1/auth/me/stats', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    await route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: stats }),
    });
  });
}

export async function mockExtendedStats(page: Page, stats: unknown = EXTENDED_STATS_RESULT): Promise<void> {
  await page.route(isExtendedStatsUrl, async (route) => {
    await fulfillJson(route, stats);
  });
}

export async function mockFriendsOverview(page: Page, overview = EMPTY_FRIENDS_OVERVIEW): Promise<void> {
  await page.route('http://localhost:3001/api/v1/friends', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    await route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: overview }),
    });
  });
}

export async function mockMatchHistory(page: Page, result: unknown = MATCH_HISTORY_RESULT): Promise<void> {
  await page.route(isMatchListUrl, async (route) => {
    await fulfillJson(route, result);
  });
}

export async function mockMatchDetail(page: Page, detail: unknown = MATCH_DETAIL): Promise<void> {
  await page.route(isMatchDetailUrl, async (route) => {
    await fulfillJson(route, detail);
  });
}
