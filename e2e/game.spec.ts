import { expect, test } from '@playwright/test';

import {
  clickStart,
  COMPUTER_STEP_TIME,
  fillLoginForm,
  freezeClock,
  getActivePlayerName,
  getEnemyFieldCell,
  getOwnFieldCell,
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
  const firstCell = getEnemyFieldCell(page);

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

  await getEnemyFieldCell(page).click();
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  await page.clock.fastForward(STEP_TIME);

  await expect(getActivePlayerName(page)).toHaveText('Bob');
  await expect(page.locator('.seabattle-field').first()).toBeVisible();
});

test('does not allow shooting an already shot cell', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await clickStart(page);

  const alice = getPlayerPanel(page, 'Alice');
  const bob = getPlayerPanel(page, 'Bob');
  const firstEnemyCell = getEnemyFieldCell(page);

  await firstEnemyCell.click();
  await expect(firstEnemyCell).toHaveClass(/(hit|miss)/);
  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('Bob');

  const bobCountsBefore = await readShotCounts(bob);
  await getOwnFieldCell(page, 1).click();
  await expect.poll(async () => (await readShotCounts(bob)).total).toBe(bobCountsBefore.total + 1);

  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  const aliceCountsBefore = await readShotCounts(alice);
  await firstEnemyCell.click();
  await page.waitForTimeout(200);

  await expect(firstEnemyCell).toHaveClass(/(hit|miss)/);
  await expect.poll(async () => (await readShotCounts(alice)).total).toBe(aliceCountsBefore.total);
});

test('lets the computer answer the player shot', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, ['Alice']);
  await clickStart(page);

  const computer = getPlayerPanel(page, 'computer');
  const countsBefore = await readShotCounts(computer);

  await getEnemyFieldCell(page).click();
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('computer');

  await page.clock.fastForward(COMPUTER_STEP_TIME);
  await expect.poll(async () => (await readShotCounts(computer)).total).toBe(countsBefore.total + 1);

  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('Alice');
});

test('keeps the compact player bar stable on a 320px viewport when the turn changes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, ['Alice']);
  await clickStart(page);

  const playersBar = page.locator('.battle-players-bar');
  const activeName = playersBar.locator('.battle-players-bar__player--active .battle-players-bar__name');
  const ownBoard = page.locator('.board-pair > section').nth(0).locator('.board');
  const enemyBoard = page.locator('.board-pair > section').nth(1).locator('.board');

  await expect(playersBar).toBeVisible();
  await expect(page.locator('.battle-ship > .player-info-container').first()).toBeHidden();
  await expect(page.locator('.board-status')).toBeHidden();
  await expect(activeName).toHaveText('Alice');
  await expect(enemyBoard).toBeVisible();
  await expect(ownBoard).toBeVisible();

  const initialPlayersBarHeight = Math.round((await playersBar.boundingBox())!.height);
  const initialEnemyBoardY = Math.round((await enemyBoard.boundingBox())!.y);
  const readNameBoxes = () =>
    playersBar.locator('.battle-players-bar__name').evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();

        return { x: Math.round(box.x), width: Math.round(box.width) };
      }),
    );
  const initialNameBoxes = await readNameBoxes();

  const enemyBox = (await enemyBoard.boundingBox())!;
  const ownBox = (await ownBoard.boundingBox())!;
  expect(enemyBox.y).toBeLessThan(ownBox.y);
  expect(enemyBox.x).toBeGreaterThanOrEqual(0);
  expect(enemyBox.x + enemyBox.width).toBeLessThanOrEqual(320);
  expect(ownBox.x).toBeGreaterThanOrEqual(0);
  expect(ownBox.x + ownBox.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await getEnemyFieldCell(page).click();
  await page.clock.fastForward(STEP_TIME);
  await expect(getActivePlayerName(page)).toHaveText('computer');
  await expect(activeName).toHaveText('computer');

  expect(Math.round((await playersBar.boundingBox())!.height)).toBe(initialPlayersBarHeight);
  expect(Math.round((await enemyBoard.boundingBox())!.y)).toBe(initialEnemyBoardY);
  expect(await readNameBoxes()).toEqual(initialNameBoxes);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await playersBar.getByRole('button', { name: 'Статистика игрока Alice' }).click();
  const dialog = page.getByRole('dialog', { name: 'Статистика игрока Alice' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('На плаву: 10 из 10');
  await expect(dialog.locator('.ship-tray__item')).toHaveCount(4);
  await expect(dialog).not.toContainText('Повреждён');
  await expect(dialog.locator('table')).toContainText('Попаданий');
  await expect(dialog.locator('table')).toContainText('Промахов');
  await expect(dialog.locator('table')).toContainText('Точность');

  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(dialog).toBeHidden();

  await playersBar.getByRole('button', { name: 'Статистика игрока computer' }).click();
  const computerDialog = page.getByRole('dialog', { name: 'Статистика игрока computer' });
  await expect(computerDialog).toBeVisible();
  await expect(computerDialog).toContainText('computer');
  await expect(computerDialog).not.toContainText('Alice');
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
