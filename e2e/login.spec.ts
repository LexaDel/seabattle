import { expect, test } from '@playwright/test';

import { getActivePlayerName, getPlayerPanel, openLogin, PLAYERS, seedRandom, startGame } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
});

test('shows a single player form by default', async ({ page }) => {
  await openLogin(page);

  await expect(page.getByRole('button', { name: /1 игрок/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Введите имя игрока 1')).toBeVisible();
  await expect(page.getByLabel('Введите имя игрока 2')).toHaveCount(0);
});

test('adds and removes the second player form when the player count changes', async ({ page }) => {
  await openLogin(page);

  await page.getByRole('button', { name: /2 игрока/ }).click();
  await expect(page.getByLabel('Введите имя игрока 2')).toBeVisible();

  await page.getByRole('button', { name: /1 игрок/ }).click();
  await expect(page.getByLabel('Введите имя игрока 2')).toHaveCount(0);
});

test('starts a two player game with the entered names', async ({ page }) => {
  await startGame(page, PLAYERS);

  await expect(getPlayerPanel(page, 'Alice')).toBeVisible();
  await expect(getPlayerPanel(page, 'Bob')).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Alice');
  await expect(page.locator('.cell')).toHaveCount(100);
  await expect(getPlayerPanel(page, 'Alice').locator('.player-ships')).toContainText('На плаву: 10 из 10');
  await expect(getPlayerPanel(page, 'Alice').locator('.ship-tray__item')).toHaveCount(4);
});

test('starts a game against the computer with one player', async ({ page }) => {
  await startGame(page, ['Alice']);

  await expect(getPlayerPanel(page, 'Alice')).toBeVisible();
  await expect(getPlayerPanel(page, 'computer')).toBeVisible();
  await expect(getPlayerPanel(page, 'computer').locator('.player-name')).toHaveClass(/computer/);
  await expect(getActivePlayerName(page)).toHaveText('Alice');
});

test('falls back to the generated name when the input is empty', async ({ page }) => {
  await startGame(page, ['']);

  await expect(getActivePlayerName(page)).toHaveText('player-1');
  await expect(getPlayerPanel(page, 'computer')).toBeVisible();
});
