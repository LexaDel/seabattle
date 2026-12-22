import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

export const PLAYERS = ['Alice', 'Bob'];
export const STEP_TIME = 1500;
export const COMPUTER_STEP_TIME = 900;

const FIXED_TIME = new Date('2026-12-16T10:00:00.000Z');

export async function seedRandom(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let seed = 20261216;

    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;

      return seed / 4294967296;
    };
  });
}

export async function freezeClock(page: Page): Promise<void> {
  await page.clock.install({ time: FIXED_TIME });
  await page.clock.pauseAt(FIXED_TIME);
}

export async function blurActiveElement(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
}

export async function openHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
}

export async function openVsComputerSetup(page: Page): Promise<void> {
  await openHome(page);
  await page.getByRole('button', { name: /Против компьютера/ }).click();
  await expect(page.getByText('Выберите уровень сложности')).toBeVisible();
}

export async function openHotSeatSetup(page: Page): Promise<void> {
  await openHome(page);
  await page.getByRole('button', { name: /На одном устройстве/ }).click();
  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
}

export async function selectDifficulty(page: Page, name: RegExp | string = /Средне/): Promise<void> {
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
}

async function confirmHandoffIfVisible(page: Page): Promise<boolean> {
  const handoffHeading = page.getByRole('heading', { name: 'Передайте устройство' });
  const isHandoff = await handoffHeading.isVisible().catch(() => false);
  if (!isHandoff) {
    return false;
  }

  const placementConfirm = page.getByRole('button', { name: /начать расстановку/ });
  if (await placementConfirm.isVisible().catch(() => false)) {
    await placementConfirm.click();
    return true;
  }

  const turnConfirm = page.getByRole('button', { name: /мой ход/ });
  if (await turnConfirm.isVisible().catch(() => false)) {
    await turnConfirm.click();
    return true;
  }

  return false;
}

export async function clickStart(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const battleField = page.locator('.board-pair');
    if (await battleField.isVisible().catch(() => false)) {
      return;
    }

    if (await confirmHandoffIfVisible(page)) {
      continue;
    }

    const startButton = page.getByRole('button', { name: 'Начать бой' });
    if (await startButton.isVisible().catch(() => false)) {
      if (await startButton.isDisabled()) {
        await page.getByRole('button', { name: 'Авторасстановка' }).click();
      }
      await startButton.click();
      continue;
    }

    await page.waitForTimeout(200);
  }

  // Confirm initial turn handoff in hot-seat battle if present.
  await confirmHandoffIfVisible(page);
  await expect(page.locator('.board-pair')).toBeVisible();
}

export async function startGame(page: Page, players: string[]): Promise<void> {
  if (players.length === 2) {
    await openHotSeatSetup(page);
  } else {
    await openVsComputerSetup(page);
    await selectDifficulty(page);
  }

  await clickStart(page);
}

export function getPlayerPanel(page: Page, name: string): Locator {
  return page.locator('.player-info-container').filter({
    has: page.locator('.player-name', { hasText: name }),
  });
}

export function getActivePlayerName(page: Page): Locator {
  return page
    .locator(
      '.player-info-container.active .player-name, .battle-players-bar__player--active .battle-players-bar__name',
    )
    .first();
}

export function getOwnFieldCell(page: Page, index = 0): Locator {
  return page.locator('.board-pair > section:nth-child(1) .cell').nth(index);
}

export function getEnemyFieldCell(page: Page, index = 0): Locator {
  return page.locator('.board-pair > section:nth-child(2) .cell').nth(index);
}

function readNumber(text: string): number {
  const match = text.match(/\d+/);

  return match ? Number(match[0]) : 0;
}

export async function readShotCounts(panel: Locator): Promise<{ hits: number; misses: number; total: number }> {
  const hits = readNumber(await panel.locator('.player-stats-table tr:nth-child(1) td').innerText());
  const misses = readNumber(await panel.locator('.player-stats-table tr:nth-child(2) td').innerText());

  return { hits, misses, total: hits + misses };
}

async function getShootableEmptyCell(page: Page): Promise<Locator> {
  await confirmHandoffIfVisible(page);

  return page
    .locator('.board-pair > section')
    .nth(1)
    .locator('.cell:not(.hit):not(.miss):not(.sunk):not(.killed)')
    .first();
}

async function waitForTurnChangeOrGameOver(page: Page, previousPlayerName: string): Promise<void> {
  const gameOver = page.locator('.game-over');
  const activePlayer = getActivePlayerName(page);
  const handoffHeading = page.getByRole('heading', { name: 'Передайте устройство' });

  await expect
    .poll(async () => {
      if (await gameOver.isVisible().catch(() => false)) {
        return true;
      }
      if (await handoffHeading.isVisible().catch(() => false)) {
        return true;
      }
      const name = await activePlayer.innerText({ timeout: 500 }).catch(() => '');
      return name.trim() !== '' && name.trim() !== previousPlayerName;
    })
    .toBe(true);

  if (await handoffHeading.isVisible().catch(() => false)) {
    await confirmHandoffIfVisible(page);
  }
}

export async function playUntilSunkShip(page: Page): Promise<Locator> {
  const sunkShip = page.locator('.cell.sunk:not(.ship-single)').first();
  const unshotCells = page.locator('.cell:not(.hit):not(.miss):not(.sunk):not(.killed)');

  for (let shot = 0; shot < 200; shot++) {
    if ((await sunkShip.count()) > 0) {
      break;
    }

    await confirmHandoffIfVisible(page);
    const activePlayerName = (await getActivePlayerName(page).innerText()).trim();
    const unshotBefore = await unshotCells.count();

    await (await getShootableEmptyCell(page)).click();
    await expect.poll(() => unshotCells.count()).toBeLessThan(unshotBefore);

    if ((await sunkShip.count()) > 0) {
      break;
    }

    await page.clock.fastForward(STEP_TIME);
    await waitForTurnChangeOrGameOver(page, activePlayerName);
  }

  await confirmHandoffIfVisible(page);
  await expect(sunkShip).toBeVisible();

  return sunkShip;
}

export async function playUntilGameOver(page: Page): Promise<Locator> {
  const gameOver = page.locator('.game-over');
  const unshotCells = page.locator('.cell:not(.hit):not(.miss):not(.sunk):not(.killed)');

  for (let shot = 0; shot < 200; shot++) {
    if (await gameOver.isVisible().catch(() => false)) {
      break;
    }

    await confirmHandoffIfVisible(page);
    const activePlayerName = (await getActivePlayerName(page).innerText()).trim();
    const unshotBefore = await unshotCells.count();

    await (await getShootableEmptyCell(page)).click();
    await expect.poll(() => unshotCells.count()).toBeLessThan(unshotBefore);

    await page.clock.fastForward(STEP_TIME);
    await waitForTurnChangeOrGameOver(page, activePlayerName);
  }

  await confirmHandoffIfVisible(page);
  await expect(gameOver).toBeVisible();

  return gameOver;
}
