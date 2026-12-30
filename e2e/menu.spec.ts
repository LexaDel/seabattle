import { expect, test } from '@playwright/test';

import { openHome } from './helpers';

const API_PATTERN = 'http://localhost:3001/**';
const AUTH_STORAGE_KEY = 'seabattle.auth.tokens';

const USER = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

const TOKENS = {
  accessToken: 'access-menu',
  refreshToken: 'refresh-menu',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

test.describe('desktop HUD menu', () => {
  test('switches theme and language', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('mb-theme', 'dark');
    });
    await openHome(page);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('switch', { name: 'Переключить на светлую тему' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByRole('button', { name: 'RU', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: /Vs computer/ })).toBeVisible();
  });

  test('navigates by nav tab and opens profile', async ({ page }) => {
    await page.route(API_PATTERN, async (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }
      const pathname = new URL(request.url()).pathname;
      if (pathname === '/api/v1/auth/me') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: USER }),
        });
        return;
      }
      if (pathname === '/api/v1/profile/stats' || pathname === '/api/v1/auth/me/stats') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: { wins: 7, losses: 3 } }),
        });
        return;
      }
      if (pathname === '/api/v1/friends') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: { friends: [], incoming: [], outgoing: [] } }),
        });
        return;
      }
      if (pathname === '/api/v1/health') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'ok' }),
        });
        return;
      }
      await route.fulfill({
        status: 404,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: false, status: 404, code: 'NOT_FOUND', message: 'Not found' }),
      });
    });

    await page.addInitScript(
      ({ key, value }) => {
        window.localStorage.setItem(key, value);
      },
      { key: AUTH_STORAGE_KEY, value: JSON.stringify(TOKENS) },
    );

    await openHome(page);
    await expect(page.getByRole('button', { name: USER.displayName })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    await expect(nav.getByRole('link', { name: 'История' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Рейтинг' })).toBeVisible();

    await nav.getByRole('link', { name: 'Играть' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();

    await page.getByRole('button', { name: USER.displayName }).click();
    await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  });
});

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('opens and closes menu', async ({ page }) => {
    await openHome(page);

    await page.getByRole('button', { name: 'Открыть меню' }).click();
    const dialog = page.getByRole('dialog', { name: 'Меню' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Играть' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'История' })).toHaveCount(0);
    await expect(dialog.getByRole('link', { name: 'Рейтинг' })).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Закрыть меню' }).click();
    await expect(dialog).toBeHidden();
  });

  test('switches theme and language from mobile menu', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('mb-theme', 'dark');
    });
    await openHome(page);

    await page.getByRole('button', { name: 'Открыть меню' }).click();
    await expect(page.getByRole('dialog', { name: 'Меню' })).toBeVisible();

    await page.getByRole('button', { name: 'Светлая' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByRole('button', { name: /Язык/ }).click();
    await page.getByRole('radio', { name: 'English' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('navigates to profile and logs out', async ({ page }) => {
    let loggedOut = false;

    await page.route(API_PATTERN, async (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }

      const pathname = new URL(request.url()).pathname;
      if (pathname === '/api/v1/auth/me') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: USER }),
        });
        return;
      }
      if (pathname === '/api/v1/profile/stats' || pathname === '/api/v1/auth/me/stats') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: { wins: 7, losses: 3 } }),
        });
        return;
      }
      if (pathname === '/api/v1/friends') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: { friends: [], incoming: [], outgoing: [] } }),
        });
        return;
      }
      if (pathname === '/api/v1/auth/logout') {
        loggedOut = true;
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ success: true, data: { message: 'ok' } }),
        });
        return;
      }
      if (pathname === '/api/v1/health') {
        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'ok' }),
        });
        return;
      }

      await route.fulfill({
        status: 404,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: false, status: 404, code: 'NOT_FOUND', message: 'Not found' }),
      });
    });

    await page.addInitScript(
      ({ key, value }) => {
        window.localStorage.setItem(key, value);
      },
      { key: AUTH_STORAGE_KEY, value: JSON.stringify(TOKENS) },
    );

    await openHome(page);
    await expect(page.getByRole('button', { name: 'Открыть меню' })).toBeVisible();

    await page.getByRole('button', { name: 'Открыть меню' }).click();
    const menu = page.getByRole('dialog', { name: 'Меню' });
    await expect(menu.getByRole('link', { name: 'История' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Рейтинг' })).toBeVisible();
    await menu.getByRole('button', { name: /Alice/ }).click();
    await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();

    await page.getByRole('button', { name: 'Выйти' }).click({ force: true });

    await expect.poll(() => loggedOut).toBe(true);
  });
});
