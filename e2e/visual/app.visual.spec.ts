import { expect, test } from '@playwright/test';

import {
  blurActiveElement,
  clickStart,
  freezeClock,
  openHome,
  openHotSeatSetup,
  openVsComputerSetup,
  playUntilGameOver,
  playUntilSunkShip,
  seedRandom,
  selectDifficulty,
} from '../helpers';
import { ONLINE_GUEST, ONLINE_HOST, seedOnlineUser, startOnlineLobbyServer } from '../onlineLobbyServer';
import { mockExtendedStats, mockFriendsOverview, mockProfileStats } from '../profileHelpers';

test.beforeEach(async ({ page }) => {
  await seedRandom(page);
});

test('home screen', async ({ page }) => {
  await openHome(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('home.png', { fullPage: true });
});

test('auth login screen', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: 'Войти' }).first().click();
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('auth-login.png', { fullPage: true });
});

test('forgot password modal', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: 'Войти' }).first().click();
  await page.getByRole('button', { name: 'Забыли пароль?' }).click();
  await expect(page.getByRole('dialog', { name: 'Восстановление пароля' })).toBeVisible();
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('forgot-password-modal.png', { fullPage: true });
});

test('online lobby waiting for an opponent', async ({ page }) => {
  const server = await startOnlineLobbyServer();

  try {
    await seedOnlineUser(page, ONLINE_HOST, server.wsUrl);
    await openHome(page);
    await page.getByRole('button', { name: /Онлайн/ }).click();
    await page.getByRole('button', { name: 'Создать комнату' }).click();
    await expect(page.getByText('ABC23456')).toBeVisible();
    await blurActiveElement(page);

    await expect(page).toHaveScreenshot('online-lobby.png', { fullPage: true });
  } finally {
    await server.close();
  }
});

test('online game board', async ({ browser }) => {
  const server = await startOnlineLobbyServer();
  const hostContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await Promise.all([
      seedOnlineUser(host, ONLINE_HOST, server.wsUrl),
      seedOnlineUser(guest, ONLINE_GUEST, server.wsUrl),
    ]);
    await Promise.all([openHome(host), openHome(guest)]);

    await host.getByRole('button', { name: /Онлайн/ }).click();
    await host.getByRole('button', { name: 'Создать комнату' }).click();
    await guest.getByRole('button', { name: /Онлайн/ }).click();
    await guest.getByLabel('Код комнаты').fill('ABC23456');
    await guest.getByRole('button', { name: 'Войти по коду' }).click();
    await host.getByRole('button', { name: 'Я готов' }).click();
    await guest.getByRole('button', { name: 'Я готов' }).click();
    await host.getByRole('button', { name: 'Начать игру' }).click();

    await host.getByRole('button', { name: 'Авторасстановка' }).click();
    await host.getByRole('button', { name: 'Готово' }).click();
    await guest.getByRole('button', { name: 'Авторасстановка' }).click();
    await guest.getByRole('button', { name: 'Готово' }).click();

    await expect(host.locator('.cell')).toHaveCount(200);
    await blurActiveElement(host);

    await expect(host).toHaveScreenshot('online-game.png', { fullPage: true });
  } finally {
    await Promise.all([hostContext.close(), guestContext.close()]);
    await server.close();
  }
});

test('profile screen', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page);
  await mockExtendedStats(page);
  await mockFriendsOverview(page);
  await openHome(page);
  await page.getByRole('button', { name: ONLINE_HOST.displayName }).click();
  await expect(page.getByText('70%')).toBeVisible();
  await expect(page.locator('.extended-stats-kpi .stat-card__value').first()).toHaveText('18');
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('profile.png', { fullPage: true });
});

test('login screen for one player', async ({ page }) => {
  await openVsComputerSetup(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('login-one-player.png', { fullPage: true });
});

test('login screen for two players', async ({ page }) => {
  await openHotSeatSetup(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('login-two-players.png', { fullPage: true });
});

test('login screen on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openVsComputerSetup(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('login-narrow.png', { fullPage: true });
});

test('placement screen for one player', async ({ page }) => {
  await openVsComputerSetup(page);
  await selectDifficulty(page, /Средне/);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('placement-one-player.png', { fullPage: true });
});

test('placement screen for two players with names', async ({ page }) => {
  await openHotSeatSetup(page);
  await page.getByLabel('Имя игрока').fill('Alice');
  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await page.getByRole('button', { name: 'Начать бой' }).click();

  await expect(page.getByRole('heading', { name: 'Передайте устройство' })).toBeVisible();
  await page.getByRole('button', { name: /начать расстановку/ }).click();

  await expect(page.getByLabel('Имя игрока')).toHaveValue('Player 2');
  await page.getByLabel('Имя игрока').fill('Bob');
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('placement-two-players.png', { fullPage: true });
});

test('placement screen after auto placement', async ({ page }) => {
  await openHotSeatSetup(page);
  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await expect(page.locator('.placement-screen .cell[class*="ship-"]')).toHaveCount(20);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('placement-auto-placed.png', { fullPage: true });
});

test('placement screen with selected ship preview', async ({ page }) => {
  await openHotSeatSetup(page);
  await page.getByRole('button', { name: /4-палубный/ }).click();
  await expect(page.locator('.placement-screen .cell--preview-valid')).toHaveCount(4);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('placement-preview.png', { fullPage: true });
});

test('placement screen with invalid out-of-bounds preview', async ({ page }) => {
  await openHotSeatSetup(page);
  await page.getByRole('button', { name: /4-палубный/ }).click();
  await page.getByRole('button', { name: 'Клетка И9', exact: true }).click();
  await expect(page.locator('.placement-screen .cell--preview-invalid')).toHaveCount(2);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('placement-preview-invalid-out-of-bounds.png', { fullPage: true });
});

test('placement screen with invalid intersecting preview', async ({ page }) => {
  await openHotSeatSetup(page);
  await page.getByRole('button', { name: /4-палубный/ }).click();
  await page.getByRole('button', { name: 'Клетка А1', exact: true }).click();
  await page.getByRole('button', { name: /3-палубный/ }).click();
  await page.getByRole('button', { name: 'Клетка А2', exact: true }).click();
  await expect(page.locator('.placement-screen .cell--preview-invalid').first()).toBeVisible();
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('placement-preview-invalid-intersection.png', { fullPage: true });
});

test('game board for two players', async ({ page }) => {
  await openHotSeatSetup(page);
  await clickStart(page);
  await expect(page.locator('.cell')).toHaveCount(200);

  await expect(page).toHaveScreenshot('game-board.png', { fullPage: true });
});

test('game board on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openHotSeatSetup(page);
  await clickStart(page);

  await expect(page).toHaveScreenshot('game-board-narrow.png', { fullPage: true });
});

test('game board on a 320px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openHotSeatSetup(page);
  await clickStart(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('game-board-320.png', { fullPage: true });
});

test('game board after a shot', async ({ page }) => {
  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  const firstCell = page.locator('.board-pair > section:nth-child(2) .cell').first();
  await firstCell.click();
  await expect(firstCell).toHaveClass(/(hit|miss)/);

  await expect(page).toHaveScreenshot('game-board-after-shot.png', { fullPage: true });
});

test('game board with a sunk ship', async ({ page }) => {
  test.setTimeout(120_000);

  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  await playUntilSunkShip(page);
  await blurActiveElement(page);

  await expect(page).toHaveScreenshot('game-board-sunk-ship.png', { fullPage: true });
});

test('game over screen', async ({ page }) => {
  test.setTimeout(120_000);

  await openHotSeatSetup(page);
  await freezeClock(page);
  await clickStart(page);

  await playUntilGameOver(page);

  await expect(page).toHaveScreenshot('game-over.png', { fullPage: true });
});
