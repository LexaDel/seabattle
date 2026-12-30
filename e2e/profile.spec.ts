import { expect, test } from '@playwright/test';

import { openHome } from './helpers';
import { ONLINE_HOST, seedOnlineUser } from './onlineLobbyServer';
import {
  mockExtendedStats,
  mockFriendsOverview,
  mockMatchDetail,
  mockMatchHistory,
  mockProfileStats,
} from './profileHelpers';

test('shows the display name and unified extended statistics without legacy duplicate cards', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page);
  await mockFriendsOverview(page);
  await openHome(page);

  await page.getByRole('button', { name: ONLINE_HOST.displayName }).click();

  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Alice')).toBeVisible();
  const statsPanel = page.getByRole('tabpanel', { name: 'Статистика' });
  await expect(statsPanel.locator('.stat-card')).toHaveCount(4);
  await expect(page.getByRole('tab', { name: 'Статистика' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Друзья' })).toHaveAttribute('aria-selected', 'false');
  await expect(page.getByRole('tab', { name: 'История' })).toHaveCount(0);

  const extendedStats = statsPanel.getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  const kpiValue = (label: string) =>
    extendedStats.locator('.stat-card').filter({ hasText: label }).locator('.stat-card__value');
  await expect(kpiValue('Всего матчей')).toHaveText('18');
  await expect(kpiValue('Побед')).toHaveText('11');
  await expect(kpiValue('Лучшая серия')).toHaveText('5');
  await expect(kpiValue('Средняя точность')).toHaveText(/^60\s*%$/);
  await expect(extendedStats.locator('.stat-card__delta')).toHaveCount(0);
  await expect(extendedStats.getByRole('heading', { name: 'Матчи по дням' })).toBeVisible();
  const dailyChart = extendedStats.getByRole('group', { name: 'Матчи по дням' });
  await expect(dailyChart).toBeVisible();
  const bars = dailyChart.locator('.ui-bar-chart__bar');
  const barHeights = await bars.evaluateAll((nodes) => nodes.map((bar) => (bar as HTMLElement).style.height));
  expect(barHeights).toEqual(['50%', '75%', '100%']);

  const secondBarTooltip = bars.nth(1).locator('.ui-bar-chart__tooltip');
  await expect(secondBarTooltip).toBeHidden();
  await bars.nth(1).hover();
  await expect(secondBarTooltip).toBeVisible();
  await expect(secondBarTooltip).toContainText(/16 декабря 2026[\s\S]*Матчи: 6/);
  await page.mouse.move(0, 0);
  await expect(secondBarTooltip).toBeHidden();

  await bars.first().focus();
  await expect(bars.first()).toBeFocused();
  await expect(bars.first().locator('.ui-bar-chart__tooltip')).toBeVisible();
  await expect(bars.first()).toHaveAttribute('aria-label', /15 декабря 2026.*Матчи: 4/);

  await page.keyboard.press('ArrowRight');
  await expect(bars.nth(1)).toBeFocused();
  await expect(bars.nth(1)).toHaveAttribute('tabindex', '0');
  await expect(bars.first()).toHaveAttribute('tabindex', '-1');
  await expect(bars.nth(1).locator('.ui-bar-chart__tooltip')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(bars.nth(1).locator('.ui-bar-chart__tooltip')).toBeHidden();
  await expect(bars.nth(1)).toBeFocused();
  await page.mouse.move(0, 0);
  await expect(extendedStats.getByRole('heading', { name: 'Соотношение' })).toBeVisible();
  await expect(extendedStats.locator('.ui-win-rate-ring__big')).toHaveText(/^61\s*%$/);
  const ringLegendTexts = await extendedStats.locator('.ui-win-rate-ring__legend-item').allInnerTexts();
  expect(ringLegendTexts).toEqual(['Победы — 11', 'Поражения — 7']);
  const dashOffset = Number(await extendedStats.locator('.ui-win-rate-ring__value').getAttribute('stroke-dashoffset'));
  expect(dashOffset).toBeCloseTo(2 * Math.PI * 56 * (1 - 11 / 18), 0);
  await expect(extendedStats.getByRole('heading', { name: 'Распределение потопленных кораблей' })).toBeVisible();

  const shipBars = extendedStats.getByRole('progressbar');
  await expect(shipBars).toHaveCount(4);
  await expect(shipBars.nth(0)).toHaveAttribute('aria-valuenow', '24');
  await expect(shipBars.nth(0)).toHaveAttribute('aria-valuemax', '24');
  await expect(shipBars.nth(0)).toHaveAttribute('aria-valuetext', 'Потоплено кораблей: 24');
  await expect(shipBars.nth(3)).toHaveAttribute('aria-valuenow', '3');
  await expect(extendedStats.getByText('Ничьи', { exact: false })).toHaveCount(0);
});

test('provides text alternatives and toggleable visible tables for all charts', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page);
  await mockFriendsOverview(page);

  await page.goto('/profile');

  const extendedStats = page
    .getByRole('tabpanel', { name: 'Статистика' })
    .getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  const barPanel = extendedStats.locator('.matches-by-day-chart');
  const barToggle = barPanel.getByRole('button', { name: 'Показать данные таблицей' });
  await expect(barToggle).toHaveAttribute('aria-expanded', 'false');
  await barToggle.click();

  const barHideToggle = barPanel.getByRole('button', { name: 'Скрыть таблицу данных' });
  await expect(barHideToggle).toHaveAttribute('aria-expanded', 'true');
  const visibleBarTable = barPanel.locator('.ui-bar-chart__table-viewport table');
  await expect(visibleBarTable).toBeVisible();
  await expect(visibleBarTable.getByText('Дата', { exact: true })).toBeVisible();
  await expect(visibleBarTable.getByText('15.12.2026', { exact: true })).toBeVisible();
  await expect(visibleBarTable.getByText('Матчи: 8', { exact: true })).toBeVisible();
  await barHideToggle.click();
  await expect(barPanel.locator('.ui-bar-chart__table-viewport')).toHaveCount(0);

  const ringPanel = extendedStats.locator('.win-rate-ring-chart');
  const ringToggle = ringPanel.getByRole('button', { name: 'Показать данные таблицей' });
  await ringToggle.click();

  const ringHideToggle = ringPanel.getByRole('button', { name: 'Скрыть таблицу данных' });
  await expect(ringHideToggle).toHaveAttribute('aria-expanded', 'true');
  const visibleRingTable = ringPanel.locator('.ui-win-rate-ring__table-viewport table');
  await expect(visibleRingTable).toBeVisible();
  await expect(visibleRingTable.getByRole('rowheader', { name: 'Победы' })).toBeVisible();
  await expect(visibleRingTable.getByRole('rowheader', { name: 'Поражения' })).toBeVisible();
  await ringHideToggle.click();

  const shipsPanel = extendedStats.locator('.ships-sunk-chart');
  for (const [label, value] of [
    ['1-палубный', '24'],
    ['2-палубный', '18'],
    ['3-палубный', '7'],
    ['4-палубный', '3'],
  ]) {
    const row = shipsPanel.getByRole('listitem').filter({ hasText: label });
    await expect(row.getByText(label, { exact: true })).toBeVisible();
    await expect(row.getByText(value, { exact: true })).toBeVisible();
  }
});

test('handles zero matches without division by zero or fake zero percentages', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page, {
    matches: 0,
    wins: 0,
    losses: 0,
    winRate: null,
    avgAccuracy: null,
    currentStreak: null,
    bestStreak: null,
    matchesByDay: [],
    shipsSunk: null,
    previousPeriod: null,
  });
  await mockFriendsOverview(page);

  await page.goto('/profile');

  const extendedStats = page
    .getByRole('tabpanel', { name: 'Статистика' })
    .getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  const kpiValue = (label: string) =>
    extendedStats.locator('.stat-card').filter({ hasText: label }).locator('.stat-card__value');
  await expect(kpiValue('Всего матчей')).toHaveText('0');
  await expect(kpiValue('Побед')).toHaveText('0');
  await expect(kpiValue('Лучшая серия')).toHaveText('—');
  await expect(kpiValue('Средняя точность')).toHaveText('—');

  await expect(extendedStats.locator('.ui-win-rate-ring__big')).toHaveText('—');
  const dashOffset = Number(await extendedStats.locator('.ui-win-rate-ring__value').getAttribute('stroke-dashoffset'));
  expect(Number.isFinite(dashOffset)).toBe(true);
  expect(dashOffset).toBeCloseTo(2 * Math.PI * 56, 0);

  await expect(extendedStats.getByText('Сыгранных матчей пока нет.')).toBeVisible();
  await expect(extendedStats.locator('.ui-bar-chart__bar')).toHaveCount(0);
  await expect(extendedStats.getByRole('progressbar')).toHaveCount(0);

  const html = await extendedStats.evaluate((element) => element.innerHTML);
  expect(html).not.toContain('NaN');
  expect(html).not.toContain('Infinity');
});

test('shows real zero percentages and zero bars when matches exist but wins and hits are zero', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page, {
    matches: 4,
    wins: 0,
    losses: 4,
    winRate: 0,
    avgAccuracy: 0,
    currentStreak: { result: 'loss', length: 4 },
    bestStreak: { result: 'loss', length: 4 },
    matchesByDay: [{ date: '2026-12-18', count: 4 }],
    shipsSunk: { '1': 0, '2': 0, '3': 0, '4': 0 },
    previousPeriod: null,
  });
  await mockFriendsOverview(page);

  await page.goto('/profile');

  const extendedStats = page
    .getByRole('tabpanel', { name: 'Статистика' })
    .getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  await expect(extendedStats.locator('.ui-win-rate-ring__big')).toHaveText(/^0\s*%$/);

  const kpiValue = (label: string) =>
    extendedStats.locator('.stat-card').filter({ hasText: label }).locator('.stat-card__value');
  await expect(kpiValue('Средняя точность')).toHaveText(/^0\s*%$/);
  await expect(kpiValue('Лучшая серия')).toHaveText('4');

  await expect(extendedStats.locator('.ui-bar-chart__bar')).toHaveCount(1);
  const shipBars = extendedStats.getByRole('progressbar');
  await expect(shipBars).toHaveCount(4);
  const widths = await shipBars
    .locator('.ui-progress__fill')
    .evaluateAll((fills) => fills.map((fill) => (fill as HTMLElement).style.width));
  expect(widths).toEqual(['0%', '0%', '0%', '0%']);
});

test('renders only deltas backed by previous period values and hides the rest', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page, {
    matches: 18,
    wins: 11,
    losses: 7,
    winRate: 11 / 18,
    avgAccuracy: 0.6,
    currentStreak: { result: 'win', length: 3 },
    bestStreak: { result: 'win', length: 5 },
    matchesByDay: [{ date: '2026-12-17', count: 18 }],
    shipsSunk: { '1': 24, '2': 18, '3': 7, '4': 3 },
    previousPeriod: { matches: 15, wins: 9, avgAccuracy: null },
  });
  await mockFriendsOverview(page);

  await page.goto('/profile');

  const extendedStats = page
    .getByRole('tabpanel', { name: 'Статистика' })
    .getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  const kpiDelta = (label: string) =>
    extendedStats.locator('.stat-card').filter({ hasText: label }).locator('.stat-card__delta');
  await expect(kpiDelta('Всего матчей')).toHaveText('+3');
  await expect(kpiDelta('Побед')).toHaveText('+2');
  await expect(kpiDelta('Лучшая серия')).toHaveCount(0);
  await expect(kpiDelta('Средняя точность')).toHaveCount(0);
  await expect(extendedStats.locator('.stat-card__delta')).toHaveCount(2);
});

test('does not duplicate wins from legacy counters when counters and history diverge', async ({ page }) => {
  const legacyStatsRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/auth/me/stats') {
      legacyStatsRequests.push(request.url());
    }
  });

  await seedOnlineUser(page, ONLINE_HOST);
  await mockProfileStats(page, { wins: 36, losses: 4 });
  await mockExtendedStats(page, {
    matches: 50,
    wins: 41,
    losses: 9,
    winRate: 41 / 50,
    avgAccuracy: 0.43,
    currentStreak: { result: 'win', length: 3 },
    bestStreak: { result: 'win', length: 24 },
    matchesByDay: [{ date: '2026-12-29', count: 50 }],
    shipsSunk: null,
    previousPeriod: null,
  });
  await mockFriendsOverview(page);

  await page.goto('/profile');

  const statsPanel = page.getByRole('tabpanel', { name: 'Статистика' });
  const extendedStats = statsPanel.getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  const kpiValue = (label: string) =>
    extendedStats.locator('.stat-card').filter({ hasText: label }).locator('.stat-card__value');
  await expect(kpiValue('Всего матчей')).toHaveText('50');
  await expect(kpiValue('Побед')).toHaveText('41');
  await expect(kpiValue('Лучшая серия')).toHaveText('24');
  await expect(kpiValue('Средняя точность')).toHaveText(/^43\s*%$/);

  expect(legacyStatsRequests).toEqual([]);
  await expect(statsPanel.locator('.stat-card')).toHaveCount(4);
  await expect(statsPanel.getByText('36', { exact: true })).toHaveCount(0);
  await expect(statsPanel.getByText('90%', { exact: true })).toHaveCount(0);
  await expect(extendedStats.getByRole('progressbar')).toHaveCount(0);
});

test('opens extended statistics via /profile deep link without a separate /stats route', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page);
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

test('does not offer unsupported period filters or propagate unsupported URL period to extended stats', async ({
  page,
}) => {
  const extendedStatsRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/api/v1/auth/me/stats/extended') {
      extendedStatsRequests.push(request.url());
    }
  });

  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page);
  await mockFriendsOverview(page);

  await page.goto('/profile?period=week&statsPeriod=month');

  await expect(page.getByRole('heading', { name: 'Профиль' })).toBeVisible();
  const extendedStats = page
    .getByRole('tabpanel', { name: 'Статистика' })
    .getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  for (const label of [/7 дней/, /30 дней/, /Неделя/, /Месяц/, /Сезон/]) {
    await expect(extendedStats.getByRole('button', { name: label })).toHaveCount(0);
  }
  await expect(extendedStats.getByRole('radiogroup')).toHaveCount(0);
  await expect(extendedStats.getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);

  expect(extendedStatsRequests.length).toBeGreaterThan(0);
  for (const requestUrl of extendedStatsRequests) {
    const period = new URL(requestUrl).searchParams.get('period');
    expect(period === null || period === 'all').toBe(true);
  }
});

test('lays out extended stats responsively to container width without horizontal scroll', async ({ page }) => {
  const days = Array.from({ length: 30 }, (_, index) => ({
    date: `2026-11-${String(index + 1).padStart(2, '0')}`,
    count: (index % 7) + 1,
  }));
  const totalMatches = days.reduce((sum, day) => sum + day.count, 0);

  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page, {
    matches: totalMatches,
    wins: 60,
    losses: totalMatches - 60,
    winRate: 60 / totalMatches,
    avgAccuracy: 0.45,
    currentStreak: { result: 'win', length: 2 },
    bestStreak: { result: 'win', length: 6 },
    matchesByDay: days,
    shipsSunk: null,
    previousPeriod: null,
  });
  await mockFriendsOverview(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/profile');

  const extendedStats = page
    .getByRole('tabpanel', { name: 'Статистика' })
    .getByRole('region', { name: 'Расширенная статистика' });
  await expect(extendedStats).toBeVisible();

  const getKpiTops = () =>
    extendedStats.locator('.stat-card').evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().top));

  const desktopTops = await getKpiTops();
  expect(desktopTops).toHaveLength(4);
  expect(desktopTops[1]).toBe(desktopTops[0]);
  expect(desktopTops[2]).toBeGreaterThan(desktopTops[0]);
  expect(desktopTops[3]).toBe(desktopTops[2]);
  await expect(extendedStats.locator('.ui-bar-chart__bar')).toHaveCount(30);

  const checkNoLabelOverlap = async () =>
    extendedStats.locator('.ui-bar-chart__label').evaluateAll((nodes) => {
      const rects = nodes.map((node) => node.getBoundingClientRect());
      return rects.some((rect, index) => index > 0 && rect.left < rects[index - 1].right);
    });

  expect(await checkNoLabelOverlap()).toBe(false);

  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const mobileTops = await getKpiTops();

    for (let index = 1; index < mobileTops.length; index += 1) {
      expect(mobileTops[index]).toBeGreaterThan(mobileTops[index - 1]);
    }

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    expect(await checkNoLabelOverlap()).toBe(false);

    const bars = extendedStats.locator('.ui-bar-chart__bar');
    for (const index of [0, 29]) {
      await bars.nth(index).hover();
      await expect(bars.nth(index).locator('.ui-bar-chart__tooltip')).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
      ).toBe(false);
    }
    await page.mouse.move(0, 0);
  }
});

test('opens history from navigation, keeps the route after reload and shows match details', async ({ page }) => {
  await seedOnlineUser(page, ONLINE_HOST);
  await mockExtendedStats(page);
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
