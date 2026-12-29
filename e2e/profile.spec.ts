import { expect, test } from '@playwright/test';

import { openHome } from './helpers';
import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';
import { mockFriendsOverview, mockProfileStats } from './profileHelpers';

test('shows the display name and profile statistics', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page);
  await mockFriendsOverview(page);
  await openHome(page);

  await page.getByRole('button', { name: ONLINE_HOST.displayName }).click();

  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Alice')).toBeVisible();
  await expect(page.getByText('Победы')).toBeVisible();
  await expect(page.getByText('7', { exact: true })).toBeVisible();
  await expect(page.getByText('Поражения')).toBeVisible();
  await expect(page.getByText('3', { exact: true })).toBeVisible();
  await expect(page.getByText('70%')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Статистика' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Друзья' })).toHaveAttribute('aria-selected', 'false');
});
