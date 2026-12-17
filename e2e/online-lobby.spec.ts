import { expect, test } from '@playwright/test';

import { openHome } from './helpers';
import { ONLINE_GUEST, ONLINE_HOST, seedOnlineUser, startOnlineLobbyServer } from './onlineLobbyServer';

test('creates, joins, readies and starts an online game with two clients', async ({ browser }) => {
  const server = await startOnlineLobbyServer();
  const hostContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });

  try {
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await Promise.all([seedOnlineUser(host, ONLINE_HOST), seedOnlineUser(guest, ONLINE_GUEST)]);
    await Promise.all([openHome(host), openHome(guest)]);

    await host.getByRole('button', { name: /Играть по сети/ }).click();
    await host.getByRole('button', { name: 'Создать комнату' }).click();

    await expect(host.getByText('ABC23456')).toBeVisible();
    await expect(host.getByText('Ожидаем соперника…')).toBeVisible();

    await guest.getByRole('button', { name: /Играть по сети/ }).click();
    await guest.getByLabel('Код комнаты').fill('ZZZZ9999');
    await guest.getByRole('button', { name: 'Войти по коду' }).click();

    await expect(guest.getByRole('alert')).toHaveText('Комната не найдена. Проверьте код.');

    await guest.getByLabel('Код комнаты').fill('ABC23456');
    await guest.getByRole('button', { name: 'Войти по коду' }).click();

    await expect(guest.getByText('Соперник в комнате. Подтвердите готовность.')).toBeVisible();
    await expect(host.getByText('Bob')).toBeVisible();

    await host.getByRole('button', { name: 'Я готов' }).click();
    await guest.getByRole('button', { name: 'Я готов' }).click();

    await expect(host.getByRole('button', { name: 'Начать игру' })).toBeEnabled();
    await host.getByRole('button', { name: 'Начать игру' }).click();

    await expect(host.locator('.cell')).toHaveCount(200);
    await expect(guest.locator('.cell')).toHaveCount(200);

    await host.locator('.board-pair section').nth(1).locator('.cell').first().click();

    await expect(host.locator('.board-pair section').nth(1).locator('.cell').first()).toHaveClass(/miss/);
    await expect(guest.locator('.board-pair section').nth(0).locator('.cell').first()).toHaveClass(/miss/);
    await expect(host.getByText('Ход соперника')).toBeVisible();
    await expect(guest.getByText('Ваш ход')).toBeVisible();

    await host.reload();
    await expect(host.getByRole('button', { name: 'Восстановить игру' })).toBeVisible();
    await host.getByRole('button', { name: 'Восстановить игру' }).click();

    await expect(host.locator('.cell')).toHaveCount(200);
    await expect(host.getByText('Ваше поле')).toBeVisible();
  } finally {
    await Promise.all([hostContext.close(), guestContext.close()]);
    await server.close();
  }
});
