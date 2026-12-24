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
import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';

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

test('prefills the player name from the profile when playing against the computer', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await openVsComputerSetup(page);
  await selectDifficulty(page);

  await expect(page.getByLabel('Имя игрока')).toHaveValue(ONLINE_HOST.displayName);
});

test('prefills the first player name from the profile for hot-seat games', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await openHotSeatSetup(page);

  await expect(page.getByLabel('Имя игрока')).toHaveValue(ONLINE_HOST.displayName);
});

test('starts hot-seat flow: mode -> placement -> battle', async ({ page }) => {
  await openHotSeatSetup(page);

  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await expect(page.getByLabel('Имя игрока')).toHaveValue('Player 1');
  await page.getByLabel('Имя игрока').fill('Alice');
  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await page.getByRole('button', { name: 'Начать бой' }).click();

  await expect(page.getByRole('heading', { name: 'Передайте устройство' })).toBeVisible();
  await expect(page.getByText('Alice — флот готов')).toBeVisible();
  await expect(page.getByText('Player 2 — расстановка кораблей')).toBeVisible();
  await page.getByRole('button', { name: /начать расстановку/ }).click();

  await expect(page.getByRole('heading', { name: 'Расстановка кораблей' })).toBeVisible();
  await expect(page.getByLabel('Имя игрока')).toHaveValue('Player 2');
  await page.getByLabel('Имя игрока').fill('Bob');
  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await page.getByRole('button', { name: 'Начать бой' }).click();

  await expect(page.getByRole('heading', { name: 'Передайте устройство' })).toBeVisible();
  await page.getByRole('button', { name: /мой ход/ }).click();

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

  await expect(page.getByRole('button', { name: 'Начать бой' })).toBeDisabled();
});

test('keeps the placement field inside its board on mobile viewports', async ({ page }) => {
  for (const width of [320, 360, 400, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await openHotSeatSetup(page);

    const layout = await page.evaluate(() => {
      const board = document.querySelector('.placement-screen__board')?.getBoundingClientRect();
      const field = document.querySelector('.placement-screen__board .seabattle-field')?.getBoundingClientRect();
      if (!board || !field) {
        throw new Error('Placement board is not rendered');
      }

      return {
        boardLeft: board.left,
        boardRight: board.right,
        fieldLeft: field.left,
        fieldRight: field.right,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });

    expect(layout.fieldLeft).toBeGreaterThanOrEqual(layout.boardLeft);
    expect(layout.fieldRight).toBeLessThanOrEqual(layout.boardRight);
    expect(layout.boardLeft).toBeGreaterThanOrEqual(0);
    expect(layout.boardRight).toBeLessThanOrEqual(width);
    expect(layout.scrollWidth).toBeLessThanOrEqual(width);
  }
});

test('placement flow: manual placement, invalid intersection, clear and auto place', async ({ page }) => {
  await openHotSeatSetup(page);

  const shipCells = page.locator('.placement-screen .cell[class*="ship-"]');

  await page.getByRole('button', { name: /4-палубный/ }).click();
  await page.getByRole('button', { name: 'Клетка А1', exact: true }).click();
  await expect(shipCells).toHaveCount(4);
  await expect(page.getByRole('status')).toContainText('Корабль поставлен: А1–Г1');

  await page.getByRole('button', { name: /3-палубный/ }).click();
  await page.getByRole('button', { name: 'Клетка А2', exact: true }).click();
  await expect(shipCells).toHaveCount(4);
  await expect(page.locator('.placement-screen .cell--preview-invalid').first()).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Нельзя поставить корабль в клетку А2');

  await page.getByRole('button', { name: 'Очистить' }).click();
  await expect(shipCells).toHaveCount(0);

  await page.getByRole('button', { name: 'Авторасстановка' }).click();
  await expect(shipCells).toHaveCount(20);
  await expect(page.getByRole('button', { name: 'Начать бой' })).toBeEnabled();
});

test('places ships with tap-to-place, preview and rotation', async ({ page }) => {
  await openHotSeatSetup(page);

  const shipCells = page.locator('.placement-screen .cell[class*="ship-"]');
  const validPreviewCells = page.locator('.placement-screen .cell--preview-valid');
  const fourDeck = page.getByRole('button', { name: /4-палубный/ });

  await fourDeck.click();
  await expect(fourDeck).toHaveAttribute('aria-pressed', 'true');
  await expect(validPreviewCells).toHaveCount(4);

  await page.getByRole('button', { name: 'Клетка И9', exact: true }).click();
  await expect(shipCells).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Нельзя поставить корабль в клетку И9');

  await page.getByRole('button', { name: 'Клетка А1', exact: true }).click();
  await expect(shipCells).toHaveCount(4);
  await expect(fourDeck).toBeDisabled();
  await expect(fourDeck).toHaveAttribute('aria-pressed', 'false');
  await expect(validPreviewCells).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Корабль поставлен: А1–Г1');

  await page.getByRole('button', { name: 'Клетка А1', exact: true }).click();
  await expect(shipCells).toHaveCount(4);
  await expect(page.getByRole('status')).toHaveText('Корабль повёрнут вертикально вокруг клетки А1');

  const threeDeck = page.getByRole('button', { name: /3-палубный/ });
  await threeDeck.click();
  await expect(threeDeck).toHaveAttribute('aria-pressed', 'true');
  await expect(validPreviewCells).toHaveCount(3);

  await threeDeck.click();
  await expect(page.getByRole('status')).toContainText('вертикально');
  await expect(validPreviewCells).toHaveCount(3);

  await page.getByRole('button', { name: 'Клетка Е1', exact: true }).click();
  await expect(shipCells).toHaveCount(7);
  await expect(threeDeck).toHaveAttribute('aria-pressed', 'false');
  await expect(validPreviewCells).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Корабль поставлен: Е1–Е3');

  await page.getByRole('button', { name: 'Клетка Е2', exact: true }).click();
  await expect(shipCells).toHaveCount(7);
  await expect(page.getByRole('status')).toHaveText('Корабль повёрнут горизонтально вокруг клетки Е2');
});

test('moves a placed ship with mouse drag and removes it outside the field', async ({ page }) => {
  await openHotSeatSetup(page);

  const shipCells = page.locator('.placement-screen .cell[class*="ship-"]');
  const threeDeck = page.getByRole('button', { name: /3-палубный/ });

  await threeDeck.click();
  await page.getByRole('button', { name: 'Клетка Б2', exact: true }).click();
  await expect(shipCells).toHaveCount(3);

  const startBox = await page.getByRole('button', { name: 'Клетка В2', exact: true }).boundingBox();
  const targetBox = await page.getByRole('button', { name: 'Клетка Д2', exact: true }).boundingBox();
  if (!startBox || !targetBox) {
    throw new Error('Placement cells are not visible');
  }

  await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 6 });
  await expect(page.locator('.placement-screen .cell--preview-valid')).toHaveCount(3);
  await page.mouse.up();

  await expect(shipCells).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Клетка Г2', exact: true })).toHaveClass(/ship/);
  await expect(page.getByRole('button', { name: 'Клетка Д2', exact: true })).toHaveClass(/ship/);
  await expect(page.getByRole('button', { name: 'Клетка Е2', exact: true })).toHaveClass(/ship/);
  await expect(page.getByRole('status')).toHaveText('Корабль перемещён в клетку Д2');

  const movedBox = await page.getByRole('button', { name: 'Клетка Д2', exact: true }).boundingBox();
  const trayBox = await page.locator('.placement-screen__tray').boundingBox();
  if (!movedBox || !trayBox) {
    throw new Error('Drag targets are not visible');
  }

  await page.mouse.move(movedBox.x + movedBox.width / 2, movedBox.y + movedBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(trayBox.x + trayBox.width / 2, trayBox.y + trayBox.height / 2, { steps: 10 });
  await page.mouse.up();

  await expect(shipCells).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Корабль убран с поля');
  await expect(threeDeck).toHaveAttribute('aria-pressed', 'false');
});

test('manually places the full fleet and starts battle', async ({ page }) => {
  await openVsComputerSetup(page);
  await selectDifficulty(page, /Легко/);

  const shipCells = page.locator('.placement-screen .cell[class*="ship-"]');
  const startButton = page.getByRole('button', { name: 'Начать бой' });

  await expect(startButton).toBeDisabled();

  const place = async (name: RegExp, cell: string) => {
    await page.getByRole('button', { name }).click();
    await page.getByRole('button', { name: `Клетка ${cell}`, exact: true }).click();
  };

  await place(/4-палубный/, 'А1');
  await place(/3-палубный/, 'А3');
  await place(/3-палубный/, 'Е1');
  await place(/2-палубный/, 'Е3');
  await place(/2-палубный/, 'А5');
  await place(/2-палубный/, 'Д5');
  await place(/1-палубный/, 'А7');
  await place(/1-палубный/, 'В7');
  await place(/1-палубный/, 'Д7');
  await place(/1-палубный/, 'Ж7');

  await expect(shipCells).toHaveCount(20);
  await expect(startButton).toBeEnabled();

  await startButton.click();

  await expect(page.locator('.board-pair')).toBeVisible();
  await expect(getActivePlayerName(page)).toHaveText('Player 1');
});
