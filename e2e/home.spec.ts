import { expect, test } from '@playwright/test';

import { openHome } from './helpers';

test('shows the main menu and locks online features for a guest', async ({ page }) => {
  await openHome(page);

  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /На одном устройстве/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /Онлайн/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Войти' }).first()).toBeEnabled();

  const nav = page.getByRole('navigation', { name: 'Основная навигация' });
  await expect(nav.getByRole('link', { name: 'История' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Рейтинг' })).toHaveCount(0);
});

test('returns from the local game setup to the main menu', async ({ page }) => {
  await openHome(page);

  await page.getByRole('button', { name: /Против компьютера/ }).click();
  await expect(page.getByText('Выберите уровень сложности')).toBeVisible();

  await page.getByRole('link', { name: 'Морской бой - на главную' }).click();
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
});

test('opens the auth screen from the main menu', async ({ page }) => {
  await openHome(page);

  await page.getByRole('button', { name: 'Войти' }).first().click();
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();

  await page.getByRole('button', { name: '← На главную' }).click();
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
});
