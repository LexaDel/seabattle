import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

const PLAYERS = ['Alice', 'Bob'];
const STEP_TIME = 1500;
const FIXED_TIME = new Date('2026-12-16T10:00:00.000Z');

async function blurActiveElement(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
}

async function openLogin(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByText('Выберите количество игроков')).toBeVisible();
}

async function fillLoginForm(page: Page, players: string[]): Promise<void> {
  await page.getByRole('combobox').selectOption(String(players.length));

  for (const [index, name] of players.entries()) {
    await page.getByLabel(`Введите имя игрока ${index + 1}`).fill(name);
  }

  await blurActiveElement(page);
}

async function startGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Начать игру' }).click();
  await expect(page.locator('.seabattle-field')).toBeVisible();
}

async function freezeClock(page: Page): Promise<void> {
  await page.clock.install({ time: FIXED_TIME });
  await page.clock.pauseAt(FIXED_TIME);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    let seed = 20261216;

    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;

      return seed / 4294967296;
    };
  });
});

test('login screen for one player', async ({ page }) => {
  await openLogin(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('login-one-player.png', { fullPage: true });
});

test('login screen for two players', async ({ page }) => {
  await openLogin(page);
  await page.getByRole('combobox').selectOption('2');
  await expect(page.getByLabel('Введите имя игрока 2')).toBeVisible();
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('login-two-players.png', { fullPage: true });
});

test('login screen on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openLogin(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('login-narrow.png', { fullPage: true });
});

test('game board for two players', async ({ page }) => {
  await openLogin(page);
  await fillLoginForm(page, PLAYERS);
  await startGame(page);
  await expect(page.locator('.cell')).toHaveCount(100);

  await expect(page).toHaveScreenshot('game-board.png', { fullPage: true });
});

test('game board on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openLogin(page);
  await fillLoginForm(page, PLAYERS);
  await startGame(page);

  await expect(page).toHaveScreenshot('game-board-narrow.png', { fullPage: true });
});

test('game board after a shot', async ({ page }) => {
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await startGame(page);

  const firstCell = page.locator('.cell').first();
  await firstCell.click();
  await expect(firstCell).toHaveClass(/(hit|miss)/);

  await expect(page).toHaveScreenshot('game-board-after-shot.png', { fullPage: true });
});

test('game over screen', async ({ page }) => {
  test.setTimeout(120_000);
  await openLogin(page);
  await freezeClock(page);
  await fillLoginForm(page, PLAYERS);
  await startGame(page);

  const gameOver = page.locator('.game-over');
  const activePlayer = page.locator('.player-info-container.active .player-name');
  const emptyCells = page.locator('.cell.empty');

  for (let shot = 0; shot < 200; shot++) {
    if (await gameOver.isVisible()) {
      break;
    }

    const activePlayerName = await activePlayer.innerText();
    const emptyCellsBefore = await emptyCells.count();

    await emptyCells.first().click();
    await expect.poll(() => emptyCells.count()).toBeLessThan(emptyCellsBefore);

    await page.clock.fastForward(STEP_TIME);
    await expect
      .poll(async () => {
        if (await gameOver.isVisible()) {
          return true;
        }

        return (await activePlayer.innerText()) !== activePlayerName;
      })
      .toBe(true);
  }

  await expect(gameOver).toBeVisible();

  await expect(page).toHaveScreenshot('game-over.png', { fullPage: true });
});
