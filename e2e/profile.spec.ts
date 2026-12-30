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
  const basicStats = statsPanel.locator('.profile-stats-content__stats');
  await expect(basicStats.getByText('Победы')).toBeVisible();
  await expect(basicStats.getByText('7', { exact: true })).toBeVisible();
  await expect(basicStats.getByText('Поражения')).toBeVisible();
  await expect(basicStats.getByText('3', { exact: true })).toBeVisible();
  await expect(basicStats.getByText('70%')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Статистика' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Друзья' })).toHaveAttribute('aria-selected', 'false');
  await expect(page.getByRole('tab', { name: 'История' })).toHaveCount(0);

  const extendedStats = statsPanel.getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();
  await expect(extendedStats.getByText('Всего матчей', { exact: true })).toBeVisible();
  await expect(extendedStats.getByText('Побед', { exact: true })).toBeVisible();
  await expect(extendedStats.getByText('Лучшая серия', { exact: true })).toBeVisible();
  await expect(extendedStats.getByText('Средняя точность', { exact: true })).toBeVisible();
  await expect(extendedStats.getByRole('heading', { name: 'Матчи по дням' })).toBeVisible();
  await expect(extendedStats.getByRole('heading', { name: 'Соотношение' })).toBeVisible();
  await expect(extendedStats.getByRole('heading', { name: 'Распределение потопленных кораблей' })).toBeVisible();
  await expect(extendedStats.getByText('Ничьи', { exact: false })).toHaveCount(0);
});

test('opens extended statistics via /profile deep link without a separate /stats route', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page);
  await mockFriendsOverview(page);

  await page.goto('/profile');

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  const statsPanel = page.getByRole('tabpanel', { name: 'Статистика' });
  await expect(statsPanel.getByRole('region', { name: 'Расширенная статистика' })).toBeVisible();

  await page.reload();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(
    page.getByRole('tabpanel', { name: 'Статистика' }).getByRole('region', { name: 'Расширенная статистика' }),
  ).toBeVisible();

  await page.goto('/stats');

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: /Против компьютера/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Профиль' })).toHaveCount(0);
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
