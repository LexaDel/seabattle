import { expect, test } from '@playwright/test';

import { openHome } from './helpers';

test('shows the main menu and locks online features for a guest', async ({ page }) => {
  await openHome(page);

  await expect(page.getByRole('button', { name: /Локальная игра/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /Играть по сети/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Профиль/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Войти / Зарегистрироваться' })).toBeEnabled();
  await expect(page.getByText('Войдите в аккаунт')).toHaveCount(2);
});

test('returns from the local game setup to the main menu', async ({ page }) => {
  await openHome(page);

  await page.getByRole('button', { name: /Локальная игра/ }).click();
  await expect(page.getByText('Выберите количество игроков')).toBeVisible();

  await page.getByRole('button', { name: /На главную/ }).click();
  await expect(page.getByRole('heading', { name: 'Морской бой' })).toBeVisible();
});

test('opens the auth screen from the main menu', async ({ page }) => {
  await openHome(page);

  await page.getByRole('button', { name: 'Войти / Зарегистрироваться' }).click();
  await expect(page.getByRole('heading', { name: 'Вход и регистрация' })).toBeVisible();

  await page.getByRole('button', { name: 'На главную' }).click();
  await expect(page.getByRole('heading', { name: 'Морской бой' })).toBeVisible();
});
