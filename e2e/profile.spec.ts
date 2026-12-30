import { expect, test } from '@playwright/test';

import { openHome } from './helpers';
import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';
import { mockFriendsOverview, mockMatchDetail, mockMatchHistory, mockProfileStats } from './profileHelpers';

test('shows the display name and profile statistics', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page);
  await mockFriendsOverview(page);
  await openHome(page);

  await page.getByRole('button', { name: ONLINE_HOST.displayName }).click();

  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Alice')).toBeVisible();
  const statsPanel = page.getByRole('tabpanel', { name: 'Статистика' });
  await expect(statsPanel.getByText('Победы')).toBeVisible();
  await expect(statsPanel.getByText('7', { exact: true })).toBeVisible();
  await expect(statsPanel.getByText('Поражения')).toBeVisible();
  await expect(statsPanel.getByText('3', { exact: true })).toBeVisible();
  await expect(statsPanel.getByText('70%')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Статистика' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Друзья' })).toHaveAttribute('aria-selected', 'false');
  await expect(page.getByRole('tab', { name: 'История' })).toHaveCount(0);
});

test('opens history from navigation, keeps the route after reload and shows match details', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page);
  await mockFriendsOverview(page);
  await mockMatchHistory(page);
  await mockMatchDetail(page);
  await openHome(page);

  await page.getByRole('link', { name: 'История' }).click();

  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole('heading', { name: 'История матчей' })).toBeVisible();
  await expect(page.getByText('Всего матчей: 1')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Список матчей' })).toBeVisible();
  await expect(page.getByText('Адмирал_Х')).toBeVisible();
  await expect(page.getByText('+16')).toBeVisible();

  await page.reload();

  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByText('Всего матчей: 1')).toBeVisible();

  await page.getByRole('button', { name: /Детали матча/ }).click();

  await expect(page.getByRole('heading', { name: 'Детали матча' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ваше поле' })).toBeVisible();
  await expect(page.getByText('12:00')).toBeVisible();
  await expect(page.locator('.history__board .seabattle-field')).toHaveCount(2);

  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page.getByRole('heading', { name: 'Детали матча' })).toHaveCount(0);
});
