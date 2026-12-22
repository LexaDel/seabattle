import { expect, test } from '@playwright/test';

import {
  getActivePlayerName,
  getPlayerPanel,
  openHome,
  openVsComputerSetup,
  seedRandom,
  selectDifficulty,
  startGame,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
});

test('shows game mode selection on home screen', async ({ page }) => {
  await openHome(page);

  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /На одном устройстве/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Онлайн/ })).toBeVisible();
});

test('opens difficulty selection for vs computer mode', async ({ page }) => {
  await openVsComputerSetup(page);

  await expect(page.getByRole('button', { name: /Легко/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Средне/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Сложно/ })).toBeVisible();
});

test('starts a two player hot-seat game', async ({ page }) => {
  await startGame(page, ['Player 1', 'Player 2']);

  await expect(getPlayerPanel(page, 'Player 1')).toBeVisible();
  await expect(getPlayerPanel(page, 'Player 2')).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Player 1');
  await expect(page.locator('.cell')).toHaveCount(200);
  await expect(getPlayerPanel(page, 'Player 1').locator('.player-ships')).toContainText('На плаву: 10 из 10');
  await expect(getPlayerPanel(page, 'Player 1').locator('.ship-tray__item')).toHaveCount(4);
});

test('starts a game against the computer with one player', async ({ page }) => {
  await startGame(page, ['Player 1']);

  await expect(getPlayerPanel(page, 'Player 1')).toBeVisible();
  await expect(getPlayerPanel(page, 'computer')).toBeVisible();
  await expect(getPlayerPanel(page, 'computer').locator('.player-name')).toHaveClass(/computer/);
  await expect(getActivePlayerName(page)).toHaveText('Player 1');
});

test('opens placement screen after choosing difficulty', async ({ page }) => {
  await openVsComputerSetup(page);
  await selectDifficulty(page, /Средне/);

  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Начать бой' })).toBeVisible();
});
