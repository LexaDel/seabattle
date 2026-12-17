import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { openHome } from './helpers';

const API_PATTERN = 'http://localhost:3001/**';
const STORAGE_KEY = 'seabattle.auth.tokens';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

const USER = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

const UNVERIFIED_USER = {
  ...USER,
  emailVerified: false,
};

const OLD_TOKENS = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
};

const NEW_TOKENS = {
  accessToken: 'access-2',
  refreshToken: 'refresh-2',
};

interface RecordedRequest {
  path: string;
  method: string;
  authorization: string | undefined;
  body: unknown;
}

type Handler = (route: Route, request: RecordedRequest) => Promise<void> | void;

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

function respondError(route: Route, status: number, message: string): Promise<void> {
  return respondJson(route, status, { success: false, status, message });
}

async function mockAuthApi(
  page: Page,
  handlers: Record<string, Handler>,
  requests: RecordedRequest[] = [],
): Promise<RecordedRequest[]> {
  await page.route(API_PATTERN, async (route) => {
    const request = route.request();

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const pathname = new URL(request.url()).pathname;
    const recorded: RecordedRequest = {
      path: pathname,
      method: request.method(),
      authorization: request.headers().authorization,
      body: request.postDataJSON(),
    };

    requests.push(recorded);

    const handler = handlers[pathname];

    if (handler === undefined) {
      await respondError(route, 404, 'Not found');
      return;
    }

    await handler(route, recorded);
  });

  return requests;
}

async function seedStoredTokens(page: Page, tokens = OLD_TOKENS): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: STORAGE_KEY, value: JSON.stringify(tokens) },
  );
}

test('logs in and logs out', async ({ page }) => {
  const requests = await mockAuthApi(page, {
    '/api/v1/auth/login': (route) => respondOk(route, { user: USER, tokens: OLD_TOKENS }),
    '/api/v1/auth/logout': (route) => respondOk(route, { message: 'Logged out successfully' }),
  });

  await openHome(page);
  await page.getByRole('button', { name: 'Войти / Зарегистрироваться' }).click();
  await page.getByLabel('Email').fill('alice@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill('Password1!');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();

  await expect(page.getByText('Alice')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Играть по сети' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();

  const storedTokens = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
  expect(storedTokens).toBe(JSON.stringify(OLD_TOKENS));

  const loginRequest = requests.find((request) => request.path === '/api/v1/auth/login');
  expect(loginRequest?.body).toEqual({ email: 'alice@example.com', password: 'Password1!' });

  await page.getByRole('button', { name: 'Выйти' }).click();

  await expect(page.getByRole('button', { name: 'Войти / Зарегистрироваться' })).toBeVisible();
  await expect.poll(() => requests.some((request) => request.path === '/api/v1/auth/logout')).toBe(true);

  const logoutRequest = requests.find((request) => request.path === '/api/v1/auth/logout');
  expect(logoutRequest?.authorization).toBe(`Bearer ${OLD_TOKENS.accessToken}`);
  expect(logoutRequest?.body).toEqual({ refreshToken: OLD_TOKENS.refreshToken });
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();
});

test('shows a translated login error', async ({ page }) => {
  await mockAuthApi(page, {
    '/api/v1/auth/login': (route) => respondError(route, 401, 'Invalid email or password'),
  });

  await openHome(page);
  await page.getByRole('button', { name: 'Войти / Зарегистрироваться' }).click();
  await page.getByLabel('Email').fill('alice@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();

  await expect(page.getByRole('alert')).toHaveText('Неверный email или пароль');
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();
});

test('registers an account and requests a password reset', async ({ page }) => {
  const requests = await mockAuthApi(page, {
    '/api/v1/auth/register': (route) =>
      respondOk(route, { message: 'If registration is possible, a verification email will be sent' }, 202),
    '/api/v1/auth/forgot-password': (route) =>
      respondOk(route, { message: 'If an account with this email exists, a password reset link has been sent' }),
  });

  await openHome(page);
  await page.getByRole('button', { name: 'Войти / Зарегистрироваться' }).click();
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  expect(new URL(page.url()).pathname).toBe('/signin');
  await expect(page.getByRole('heading', { name: 'Регистрация' })).toBeVisible();
  await page.getByLabel('Имя игрока').fill('Alice');
  await page.getByLabel('Email').fill('alice@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill('Password1!');
  await page.getByLabel('Повторите пароль').fill('Password1!');
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();

  await expect(page.getByRole('heading', { name: 'Проверьте почту' })).toBeVisible();
  expect(requests.find((request) => request.path === '/api/v1/auth/register')?.body).toEqual({
    displayName: 'Alice',
    email: 'alice@example.com',
    password: 'Password1!',
  });

  await page.getByRole('button', { name: 'Ко входу' }).click();
  expect(new URL(page.url()).pathname).toBe('/login');
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  await page.getByRole('button', { name: 'Забыли пароль?' }).click();
  expect(new URL(page.url()).pathname).toBe('/login');
  const forgotDialog = page.getByRole('dialog', { name: 'Восстановление пароля' });
  await expect(forgotDialog).toBeVisible();
  await forgotDialog.getByLabel('Email').fill('alice@example.com');
  await page.getByRole('button', { name: 'Отправить ссылку' }).click();

  await expect(page.getByRole('heading', { name: 'Письмо отправлено' })).toBeVisible();
  expect(requests.find((request) => request.path === '/api/v1/auth/forgot-password')?.body).toEqual({
    email: 'alice@example.com',
  });
});

test('restores a session, refreshes tokens and resends the verification email', async ({ page }) => {
  await seedStoredTokens(page);

  const requests = await mockAuthApi(page, {
    '/api/v1/auth/me': (route, request) => {
      if (request.authorization === `Bearer ${NEW_TOKENS.accessToken}`) {
        return respondOk(route, UNVERIFIED_USER);
      }

      return respondError(route, 401, 'Unauthorized');
    },
    '/api/v1/auth/refresh': (route) => respondOk(route, NEW_TOKENS),
    '/api/v1/auth/resend-verification': (route) => respondOk(route, { message: 'sent' }),
  });

  await openHome(page);

  await expect(page.getByText('Alice')).toBeVisible();
  await expect(page.getByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Играть по сети' })).toBeDisabled();

  expect(requests.find((request) => request.path === '/api/v1/auth/refresh')?.body).toEqual({
    refreshToken: OLD_TOKENS.refreshToken,
  });
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBe(JSON.stringify(NEW_TOKENS));

  await page.getByRole('button', { name: 'Отправить письмо ещё раз' }).click();

  await expect(page.getByRole('status')).toHaveText('Письмо отправлено. Проверьте почту.');
  expect(requests.find((request) => request.path === '/api/v1/auth/resend-verification')?.authorization).toBe(
    `Bearer ${NEW_TOKENS.accessToken}`,
  );
});

test('confirms an email via a deep link', async ({ page }) => {
  const requests = await mockAuthApi(page, {
    '/api/v1/auth/verify-email': (route) => respondOk(route, { message: 'Email verified successfully' }),
  });

  await page.goto('/verify-email?token=verify-token');

  await expect(page.getByRole('heading', { name: 'Email подтверждён' })).toBeVisible();
  expect(requests.find((request) => request.path === '/api/v1/auth/verify-email')?.body).toEqual({
    token: 'verify-token',
  });
  expect(new URL(page.url()).pathname).toBe('/login');

  await page.getByRole('button', { name: '← На главную' }).click();
  await expect(page.getByRole('heading', { name: 'Морской бой' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
});

test('resets a password via a deep link', async ({ page }) => {
  const requests = await mockAuthApi(page, {
    '/api/v1/auth/reset-password': (route) => respondOk(route, { message: 'Password reset successfully' }),
  });

  await page.goto('/reset-password?token=reset-token');

  const resetDialog = page.getByRole('dialog', { name: 'Новый пароль' });
  await expect(resetDialog).toBeVisible();
  await resetDialog.getByLabel('Новый пароль').fill('NewPassword1!');
  await resetDialog.getByLabel('Повторите пароль').fill('NewPassword1!');
  await page.getByRole('button', { name: 'Сохранить пароль' }).click();

  const updatedDialog = page.getByRole('dialog', { name: 'Пароль обновлён' });
  await expect(updatedDialog.getByRole('heading', { name: 'Пароль обновлён' })).toBeVisible();
  expect(requests.find((request) => request.path === '/api/v1/auth/reset-password')?.body).toEqual({
    token: 'reset-token',
    password: 'NewPassword1!',
  });
  expect(new URL(page.url()).pathname).toBe('/login');

  await updatedDialog.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
});
