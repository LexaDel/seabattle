import { expect, test } from '@playwright/test';

import {
  clickStart,
  COMPUTER_STEP_TIME,
  freezeClock,
  getActivePlayerName,
  getEnemyFieldCell,
  getPlayerPanel,
  openHotSeatSetup,
  openVsComputerSetup,
  playUntilGameOver,
  playUntilSunkShip,
  readShotCounts,
  seedRandom,
  selectDifficulty,
  shootEnemyUntilMiss,
  STEP_TIME,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
});

test('hot-seat handoff hides boards and preserves turn order between players', async ({ page }) => {
  await openHotSeatSetup(page);
  await freezeClock(page);

  await page.getByLabel('Имя игрока').fill('Alice');
  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await page.getByRole('button', { name: 'Начать бой' }).click();

  const handoffHeading = page.getByRole('heading', { name: 'Передайте устройство' });
  const boardPair = page.locator('.board-pair');

  await expect(handoffHeading).toBeVisible();
  await expect(boardPair).toBeHidden();
  await expect(page.getByText('Alice — флот готов')).toBeVisible();
  await expect(page.getByText('Player 2 — расстановка кораблей')).toBeVisible();

  const confirmPlacement = page.getByRole('button', { name: /начать расстановку/ });
  await expect(confirmPlacement).toBeFocused();
  await confirmPlacement.press('Enter');

  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await page.getByLabel('Имя игрока').fill('Bob');
  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await page.getByRole('button', { name: 'Начать бой' }).click();

  await expect(handoffHeading).toBeVisible();
  await expect(boardPair).toBeHidden();
  await expect(page.getByText('Следующий ход:')).toBeVisible();
  await expect(page.getByText('Alice', { exact: true })).toBeVisible();

  const confirmTurn = page.getByRole('button', { name: /мой ход/ });
  await expect(confirmTurn).toBeFocused();
  await confirmTurn.press('Enter');

  await expect(boardPair).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Alice');

  await shootEnemyUntilMiss(page, 'Alice');

  await expect(handoffHeading).toBeVisible();
  await expect(boardPair).toBeHidden();
  await expect(page.getByText('Alice — ход завершён')).toBeVisible();
  await expect(page.getByText('Bob — готов к ходу')).toBeVisible();
  await page.getByRole('button', { name: 'Я Bob, мой ход' }).click();

  await expect(boardPair).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Bob');
});

test('registers a shot on the opponent field', async ({ page }) => {
  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  const player1 = getPlayerPanel(page, 'Player 1');
  const countsBefore = await readShotCounts(player1);
  const firstCell = getEnemyFieldCell(page);

  await firstCell.click();

  await expect(firstCell).toHaveClass(/(hit|miss)/);
  await expect.poll(async () => (await readShotCounts(player1)).total).toBe(countsBefore.total + 1);
  await expect(getActivePlayerName(page)).toHaveText('Player 1');
});

test('passes the turn to the next player after the step time', async ({ page }) => {
  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  await shootEnemyUntilMiss(page, 'Player 1');

  await expect(page.getByRole('heading', { name: 'Передайте устройство' })).toBeVisible();
  await page.getByRole('button', { name: /мой ход/ }).click();

  await expect(getActivePlayerName(page)).toHaveText('Player 2');
  await expect(page.locator('.seabattle-field').first()).toBeVisible();
});

test('does not allow shooting an already shot cell', async ({ page }) => {
  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  const player1 = getPlayerPanel(page, 'Player 1');

  const player1MissCell = await shootEnemyUntilMiss(page, 'Player 1');
  await expect(page.getByRole('heading', { name: 'Передайте устройство' })).toBeVisible();
  await page.getByRole('button', { name: /мой ход/ }).click();
  await expect(getActivePlayerName(page)).toHaveText('Player 2');

  await shootEnemyUntilMiss(page, 'Player 2');

  await expect(page.getByRole('heading', { name: 'Передайте устройство' })).toBeVisible();
  await page.getByRole('button', { name: /мой ход/ }).click();
  await expect(getActivePlayerName(page)).toHaveText('Player 1');

  const player1CountsBefore = await readShotCounts(player1);
  await player1MissCell.click();
  await page.waitForTimeout(200);

  await expect(player1MissCell).toHaveClass(/(hit|miss)/);
  await expect.poll(async () => (await readShotCounts(player1)).total).toBe(player1CountsBefore.total);
});

test('disables surrounding cells after a ship is sunk', async ({ page }) => {
  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  await playUntilSunkShip(page);

  const sunkCells = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.board-pair > section:nth-child(2) .cell.sunk')).map((cell) => ({
      x: Number(cell.getAttribute('data-cell-x')),
      y: Number(cell.getAttribute('data-cell-y')),
    })),
  );
  const sunkKeys = new Set(sunkCells.map(({ x, y }) => `${x},${y}`));
  const neighbors = new Set<string>();

  for (const { x, y } of sunkCells) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx > 9 || ny < 0 || ny > 9 || sunkKeys.has(`${nx},${ny}`)) continue;
        neighbors.add(`${nx},${ny}`);
      }
    }
  }

  expect(neighbors.size).toBeGreaterThan(0);
  for (const key of neighbors) {
    const [x, y] = key.split(',');
    const neighbor = page
      .locator('.board-pair > section:nth-child(2)')
      .locator(`.cell[data-cell-x="${x}"][data-cell-y="${y}"]`);
    await expect(neighbor).toHaveClass(/\bmiss\b/);
  }

  const activePlayerBefore = await getActivePlayerName(page).innerText();
  const countsBefore = await readShotCounts(getPlayerPanel(page, activePlayerBefore));
  const [targetKey] = neighbors;
  const [targetX, targetY] = targetKey.split(',');
  await page
    .locator('.board-pair > section:nth-child(2)')
    .locator(`.cell[data-cell-x="${targetX}"][data-cell-y="${targetY}"]`)
    .click();
  await page.waitForTimeout(200);

  await expect
    .poll(async () => (await readShotCounts(getPlayerPanel(page, activePlayerBefore))).total)
    .toBe(countsBefore.total);
  await expect(getActivePlayerName(page)).toHaveText(activePlayerBefore);
});

test('lets the computer answer the player shot', async ({ page }) => {
  await openVsComputerSetup(page);
  await selectDifficulty(page);
  await freezeClock(page);
  await clickStart(page);

  const computer = getPlayerPanel(page, 'computer');
  const countsBefore = await readShotCounts(computer);

  await shootEnemyUntilMiss(page, 'Player 1');
  await expect(getActivePlayerName(page)).toHaveText('computer');

  await page.clock.fastForward(COMPUTER_STEP_TIME);
  await expect.poll(async () => (await readShotCounts(computer)).total).toBeGreaterThan(countsBefore.total);

  await expect
    .poll(async () => {
      await page.clock.fastForward(COMPUTER_STEP_TIME + STEP_TIME);
      return await getActivePlayerName(page)
        .innerText()
        .catch(() => '');
    })
    .toBe('Player 1');
});

test('keeps the compact player bar stable on a 320px viewport when the turn changes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openVsComputerSetup(page);
  await selectDifficulty(page);
  await freezeClock(page);
  await clickStart(page);

  const playersBar = page.locator('.battle-players-bar');
  const activeName = playersBar.locator('.battle-players-bar__player--active .battle-players-bar__name');
  const ownBoard = page.locator('.board-pair > section').nth(0).locator('.board');
  const enemyBoard = page.locator('.board-pair > section').nth(1).locator('.board');

  await expect(playersBar).toBeVisible();
  await expect(page.locator('.battle-ship > .player-info-container').first()).toBeHidden();
  await expect(page.locator('.board-status')).toBeHidden();
  await expect(activeName).toHaveText('Player 1');
  await expect(enemyBoard).toBeVisible();
  await expect(ownBoard).toBeVisible();

  const initialPlayersBarHeight = Math.round((await playersBar.boundingBox())!.height);
  const initialOwnBoardY = Math.round((await ownBoard.boundingBox())!.y);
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
  expect(ownBox.y).toBeLessThan(enemyBox.y);
  expect(enemyBox.x).toBeGreaterThanOrEqual(0);
  expect(enemyBox.x + enemyBox.width).toBeLessThanOrEqual(320);
  expect(ownBox.x).toBeGreaterThanOrEqual(0);
  expect(ownBox.x + ownBox.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await shootEnemyUntilMiss(page, 'Player 1');
  await expect(getActivePlayerName(page)).toHaveText('computer');
  await expect(activeName).toHaveText('computer');

  expect(Math.round((await playersBar.boundingBox())!.height)).toBe(initialPlayersBarHeight);
  expect(Math.round((await ownBoard.boundingBox())!.y)).toBe(initialOwnBoardY);
  expect(Math.round((await enemyBoard.boundingBox())!.y)).toBe(initialEnemyBoardY);
  expect(await readNameBoxes()).toEqual(initialNameBoxes);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await playersBar.getByRole('button', { name: 'Статистика игрока Player 1' }).click();
  const dialog = page.getByRole('dialog', { name: 'Статистика игрока Player 1' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('На плаву: 10 из 10');
  await expect(dialog.locator('.ship-tray__item')).toHaveCount(4);
  await expect(dialog).not.toContainText('Попадания');
  await expect(dialog.locator('table')).toContainText('Промахов');
  await expect(dialog.locator('table')).toContainText('Попаданий');
  await expect(dialog.locator('table')).toContainText('Точность');

  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(dialog).toBeHidden();

  await playersBar.getByRole('button', { name: 'Статистика игрока computer' }).click();
  const computerDialog = page.getByRole('dialog', { name: 'Статистика игрока computer' });
  await expect(computerDialog).toBeVisible();
  await expect(computerDialog).toContainText('computer');
  await expect(computerDialog).not.toContainText('Player 1');
});

test('finishes the game when all ships are destroyed', async ({ page }) => {
  test.setTimeout(120_000);

  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  await playUntilGameOver(page);

  await expect(page.getByText('Игра окончена')).toBeVisible();
  await expect(page.locator('.game-over')).toContainText(/Победил (Player 1|Player 2)/);
  await expect(page.locator('.seabattle-field')).toHaveCount(0);
});
