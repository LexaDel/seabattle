import { expect, test } from '@playwright/test';

import {
  clickStart,
  COMPUTER_STEP_TIME,
  fillLoginForm,
  freezeClock,
  getActivePlayerName,
  getPlayerPanel,
  openLogin,
  PLAYERS,
  playUntilGameOver,
  readShotCounts,
  seedRandom,
  STEP_TIME,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
});

test('registers a shot on the opponent field', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await clickStart(page);

  const alice = getPlayerPanel(page, 'Alice');
  const countsBefore = await readShotCounts(alice);
  const firstCell = page.locator('.cell').first();

  await firstCell.click();

  await expect(firstCell).toHaveClass(/(hit|miss)/);
  await expect.poll(async () => (await readShotCounts(alice)).total).toBe(countsBefore.total + 1);
  await expect(getActivePlayerName(page)).toHaveText('Alice');
});

test('passes the turn to the next player after the step time', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await clickStart(page);

  await page.locator('.cell').first().click();
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  await page.clock.fastForward(STEP_TIME);

  await expect(getActivePlayerName(page)).toHaveText('Bob');
  await expect(page.locator('.seabattle-field')).toBeVisible();
});

test('does not allow shooting an already shot cell', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await clickStart(page);

  const alice = getPlayerPanel(page, 'Alice');
  const bob = getPlayerPanel(page, 'Bob');
  const firstCell = page.locator('.cell').first();

  await firstCell.click();
  await expect(firstCell).toHaveClass(/(hit|miss)/);
  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('Bob');

  const bobCountsBefore = await readShotCounts(bob);
  await page.locator('.cell').nth(1).click();
  await expect.poll(async () => (await readShotCounts(bob)).total).toBe(bobCountsBefore.total + 1);

  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  const aliceCountsBefore = await readShotCounts(alice);
  await firstCell.click();
  await page.waitForTimeout(200);

  await expect(firstCell).toHaveClass(/(hit|miss)/);
  await expect.poll(async () => (await readShotCounts(alice)).total).toBe(aliceCountsBefore.total);
});

test('lets the computer answer the player shot', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, ['Alice']);
  await clickStart(page);

  const computer = getPlayerPanel(page, 'computer');
  const countsBefore = await readShotCounts(computer);

  await page.locator('.cell').first().click();
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('computer');

  await page.clock.fastForward(COMPUTER_STEP_TIME);
  await expect.poll(async () => (await readShotCounts(computer)).total).toBe(countsBefore.total + 1);

  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('Alice');
});

test('keeps the layout stable on a 320px viewport when the turn changes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, ['Alice']);
  await clickStart(page);

  const statusBar = page.locator('.ui-status-bar');
  const turnIndicator = page.locator('.ui-turn-indicator');
  const board = page.locator('.board');

  const initialBarHeight = Math.round((await statusBar.boundingBox())!.height);
  const initialTurnWidth = Math.round((await turnIndicator.boundingBox())!.width);

  const boardBox = (await board.boundingBox())!;
  expect(boardBox.x).toBeGreaterThanOrEqual(0);
  expect(boardBox.x + boardBox.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.locator('.cell').first().click();
  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('computer');
  await expect(page.locator('.ui-status-bar__hint--empty')).toHaveText('');

  expect(Math.round((await statusBar.boundingBox())!.height)).toBe(initialBarHeight);
  expect(Math.round((await turnIndicator.boundingBox())!.width)).toBe(initialTurnWidth);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('finishes the game when all ships are destroyed', async ({ page }) => {
  test.setTimeout(120_000);

  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await clickStart(page);

  await playUntilGameOver(page);

  await expect(page.getByText('Игра окончена')).toBeVisible();
  await expect(page.locator('.game-over')).toContainText(/Победил (Alice|Bob)/);
  await expect(page.locator('.seabattle-field')).toHaveCount(0);
});
