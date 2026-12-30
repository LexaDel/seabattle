import type { Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { clickStart, freezeClock, openVsComputerSetup, selectDifficulty } from './helpers';
import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';
import { mockFriendsOverview, mockProfileStats } from './profileHelpers';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

async function playAiGameUntilOver(page: import('@playwright/test').Page): Promise<void> {
  const gameOver = page.locator('.game-over');

  for (let step = 0; step < 300; step += 1) {
    await page.clock.runFor(3000);

    if (await gameOver.isVisible().catch(() => false)) {
      return;
    }

    const shootable = page
      .locator('.cell--interactive:not(.cell--disabled):not(.hit):not(.miss):not(.sunk):not(.killed)')
      .first();
    if ((await shootable.count()) === 0) {
      continue;
    }

    await shootable.click();
    await page.clock.runFor(3000);

    if (await gameOver.isVisible().catch(() => false)) {
      return;
    }
  }

  throw new Error('AI game did not finish within 500 steps');
}

interface PostedAiMatch {
  clientMatchId: string;
  aiDifficulty: string;
  result: 'win' | 'loss';
  you: { shots: number; hits: number; misses: number };
  ai: { shots: number };
}

test('records a finished game against the computer to server history and shows it on /history', async ({ page }) => {
  test.setTimeout(120_000);
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page);
  await mockFriendsOverview(page);

  const postedMatches: PostedAiMatch[] = [];

  await page.route('http://localhost:3001/api/v1/matches/ai', async (route: Route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    postedMatches.push(route.request().postDataJSON() as PostedAiMatch);
    await route.fulfill({
      status: 201,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: { id: 'ai-e2e-match-1' } }),
    });
  });

  await page.route(
    (url) => url.pathname === '/api/v1/matches',
    async (route: Route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }

      const posted = postedMatches[0];
      const items =
        posted === undefined
          ? []
          : [
              {
                id: 'ai-e2e-match-1',
                mode: 'AI',
                aiDifficulty: posted.aiDifficulty,
                status: 'FINISHED',
                result: posted.result,
                opponent: { userId: null, displayName: 'computer' },
                finishedAt: new Date().toISOString(),
                startedAt: new Date().toISOString(),
                durationSec: 60,
                shots: posted.you.shots,
                hits: posted.you.hits,
                misses: posted.you.misses,
                accuracy: posted.you.shots > 0 ? posted.you.hits / posted.you.shots : null,
                rating: null,
                dataAvailability: { shots: true, shipStats: true, boards: false, rating: false },
              },
            ];

      await route.fulfill({
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          success: true,
          data: { items, pagination: { page: 1, limit: 20, total: items.length, totalPages: items.length ? 1 : 0 } },
        }),
      });
    },
  );

  await openVsComputerSetup(page);
  await selectDifficulty(page);
  await freezeClock(page);
  await clickStart(page);
  await playAiGameUntilOver(page);
  await page.clock.resume();

  await expect(page.locator('.game-over')).toBeVisible();
  await expect.poll(() => postedMatches.length).toBe(1);
  expect(postedMatches[0]?.aiDifficulty).toBe('medium');
  expect(postedMatches[0]?.you.shots).toBe((postedMatches[0]?.you.hits ?? 0) + (postedMatches[0]?.you.misses ?? 0));

  await page.getByRole('button', { name: 'В меню' }).click();
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  await page.getByRole('link', { name: 'История' }).click();

  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole('heading', { name: 'История матчей' })).toBeVisible();
  await expect(page.getByText('Всего матчей: 1')).toBeVisible();

  const table = page.getByRole('table', { name: 'Список матчей' });
  await expect(table.getByText('ИИ «Средне»')).toBeVisible();
  await expect(table.getByText('Тренировка')).toBeVisible();
  await expect(table.getByText(postedMatches[0]?.result === 'win' ? 'Победа' : 'Поражение')).toBeVisible();
});
