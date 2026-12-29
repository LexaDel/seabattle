import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { openHome } from './helpers';

const API_PATTERN = 'http://localhost:3001/**';
const LOCALE_STORAGE_KEY = 'seabattle.locale';
const AUTH_STORAGE_KEY = 'seabattle.auth.tokens';

const USER = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

const TOKENS = {
  accessToken: 'access-i18n',
  refreshToken: 'refresh-i18n',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

function respondJson(route: Route, status: number, body: unknown): Promise<void> {
  return route.fulfill({
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function respondOk(route: Route, data: unknown, status = 200): Promise<void> {
  return respondJson(route, status, { success: true, data });
}

async function mockAuthApi(page: Page): Promise<void> {
  await page.route(API_PATTERN, async (route) => {
    const request = route.request();

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const pathname = new URL(request.url()).pathname;

    if (pathname === '/api/v1/auth/me') {
      await respondOk(route, USER);
      return;
    }

    if (pathname === '/api/v1/auth/me/stats') {
      await respondOk(route, { wins: 0, losses: 0 });
      return;
    }

    if (pathname === '/api/v1/health') {
      await respondJson(route, 200, { status: 'ok' });
      return;
    }

    await respondJson(route, 404, { success: false, status: 404, code: 'NOT_FOUND', message: 'Not found' });
  });
}

async function seedStoredTokens(page: Page): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: AUTH_STORAGE_KEY, value: JSON.stringify(TOKENS) },
  );
}

async function loginAsAlice(page: Page): Promise<void> {
  await seedStoredTokens(page);
  await mockAuthApi(page);
  await page.goto('/');

  await expect(page.getByRole('button', { name: USER.displayName })).toBeVisible();
}

test.describe('i18n acceptance', () => {
  test.use({ locale: 'ru-RU' });

  test('uses Russian by default for ru-RU browser locale', async ({ page }) => {
    await openHome(page);

    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  });

  test('switches to English via desktop language switcher and persists after reload', async ({ page }) => {
    await loginAsAlice(page);

    await page.getByRole('button', { name: 'RU', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: /Vs computer/ })).toBeVisible();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), LOCALE_STORAGE_KEY)).toBe('en');

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: /Vs computer/ })).toBeVisible();
  });

  test('returns to system language from manual English', async ({ page }) => {
    await page.addInitScript(
      ({ key, value }) => {
        window.localStorage.setItem(key, value);
      },
      { key: LOCALE_STORAGE_KEY, value: 'en' },
    );

    await loginAsAlice(page);

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'System' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), LOCALE_STORAGE_KEY)).toBe('system');
  });

  test.describe('system locale detection', () => {
    test.use({ locale: 'en-US' });

    test('uses English for en-US system locale', async ({ page }) => {
      await page.goto('/');

      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.getByRole('button', { name: /Vs computer/ })).toBeVisible();
    });
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('switches language via mobile menu as a guest', async ({ page }) => {
      await openHome(page);

      await page.locator('.layout-header__menu-toggle').click();
      await page.getByRole('button', { name: /Язык/ }).click();
      await page.getByRole('radio', { name: 'English' }).click();

      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.getByRole('button', { name: /Vs computer/ })).toBeVisible();
      expect(await page.evaluate((key) => window.localStorage.getItem(key), LOCALE_STORAGE_KEY)).toBe('en');
    });

    test('preserves local game state when switching language', async ({ page }) => {
      await openHome(page);

      await page.getByRole('button', { name: /На одном устройстве/ }).click();
      await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();

      await page.getByRole('button', { name: 'Авторасстановка' }).click();
      await expect(page.getByRole('button', { name: 'Начать бой' })).toBeVisible();

      await page.locator('.layout-header__menu-toggle').click();
      await page.getByRole('button', { name: /Язык/ }).click();
      await page.getByRole('radio', { name: 'English' }).click();

      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.getByRole('heading', { name: 'Ship placement' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start battle' })).toBeVisible();
    });
  });
});
