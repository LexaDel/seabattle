import type { Page } from '@playwright/test';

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
