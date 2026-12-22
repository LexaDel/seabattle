import { expect, test } from '@playwright/test';

import {
  clickStart,
  getActivePlayerName,
  getPlayerPanel,
  openHome,
  openHotSeatSetup,
  openVsComputerSetup,
  seedRandom,
  selectDifficulty,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
});

test('shows game mode selection on home screen', async ({ page }) => {
  await openHome(page);

  await expect(page.getByRole('heading', { name: 'Играть' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /На одном устройстве/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Онлайн/ })).toBeVisible();
});

test('starts vs computer flow: mode -> difficulty -> placement -> battle', async ({ page }) => {
  await openVsComputerSetup(page);

  await expect(page.getByRole('heading', { name: 'Против компьютера' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Легко/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Средне/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Сложно/ })).toBeVisible();

  await selectDifficulty(page, /Средне/);

  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await expect(page.getByLabel('Имя игрока')).toHaveValue('Player 1');

  await page.getByLabel('Имя игрока').fill('Captain');
  await clickStart(page);

  await expect(getPlayerPanel(page, 'Captain')).toBeVisible();
  await expect(getPlayerPanel(page, 'computer')).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Captain');
});

test('starts hot-seat flow: mode -> placement -> battle', async ({ page }) => {
  await openHotSeatSetup(page);

  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await expect(page.getByLabel('Игрок 1')).toHaveValue('Player 1');
  await expect(page.getByLabel('Игрок 2')).toHaveValue('Player 2');

  await page.getByLabel('Игрок 1').fill('Alice');
  await page.getByLabel('Игрок 2').fill('Bob');
  await clickStart(page);

  await expect(getPlayerPanel(page, 'Alice')).toBeVisible();
  await expect(getPlayerPanel(page, 'Bob')).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Alice');
  await expect(page.locator('.cell')).toHaveCount(200);
});

test('auto places and clears ships on placement screen', async ({ page }) => {
  await openHotSeatSetup(page);

  const shipCells = page.locator('.placement-screen .cell[class*="ship-"]');
  await expect(shipCells).toHaveCount(0);

  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await expect(shipCells).toHaveCount(20);

  await page.getByRole('button', { name: 'Очистить' }).click();
  await expect(shipCells).toHaveCount(0);

  await expect(page.getByRole('button', { name: 'Начать бой' })).toBeEnabled();
});
