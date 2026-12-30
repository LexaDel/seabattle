import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { formatNumber, formatPercent } from '@/shared/i18n';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { ExtendedStats } from '../../model';

import { ExtendedStatsContent } from './ExtendedStatsContent';

const STORY_TOKENS = { accessToken: 'extended-stats-story-access', refreshToken: 'extended-stats-story-refresh' };

const BASE_STATS: ExtendedStats = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [
    { date: '2026-12-15', count: 4 },
    { date: '2026-12-16', count: 6 },
    { date: '2026-12-17', count: 8 },
  ],
  shipsSunk: { '1': 24, '2': 18, '3': 7, '4': 3 },
  previousPeriod: null,
};

const EMPTY_STATS: ExtendedStats = {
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
};

const LONG_VALUES_STATS: ExtendedStats = {
  matches: 1_000_000,
  wins: 600_000,
  losses: 400_000,
  winRate: 0.6,
  avgAccuracy: 0.625,
  currentStreak: { result: 'win', length: 98_765 },
  bestStreak: { result: 'win', length: 123_456 },
  matchesByDay: Array.from({ length: 30 }, (_, index) => ({
    date: `2026-11-${String(index + 1).padStart(2, '0')}`,
    count: 1000 + index * 37,
  })),
  shipsSunk: { '1': 50_000, '2': 30_000, '3': 20_000, '4': 10_000 },
  previousPeriod: null,
};

interface ExtendedStatsStoryParameters {
  stats?: ExtendedStats;
  pending?: boolean;
  failFirst?: boolean;
}

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const ExtendedStatsMockProvider: FC<ExtendedStatsStoryParameters & { children: ReactNode }> = ({
  stats = BASE_STATS,
  pending = false,
  failFirst = false,
  children,
}) => {
  const { setTokens, clearTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);
    let failed = false;

    const cleanupFetchMock = installStoryFetchMock(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(url, window.location.origin);

      if (parsed.pathname !== '/api/v1/auth/me/stats/extended') {
        return null;
      }

      if (pending) {
        return new Promise<Response>(() => {});
      }

      if (failFirst && !failed) {
        failed = true;
        throw new TypeError('Failed to fetch');
      }

      await new Promise((resolve) => setTimeout(resolve, 20));
      return jsonResponse(stats);
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      } else {
        clearTokens();
      }
    };
  }, [stats, pending, failFirst, setTokens, clearTokens]);

  return <>{children}</>;
};

function getRowHeaderTexts(table: HTMLElement): string[] {
  return Array.from(table.querySelectorAll('tbody th[scope="row"]')).map((node) => node.textContent?.trim() ?? '');
}

function getRowCellTexts(table: HTMLElement): string[] {
  return Array.from(table.querySelectorAll('tbody td')).map((node) => node.textContent?.trim() ?? '');
}

async function expectRussianChartAlternatives(canvas: ReturnType<typeof within>): Promise<void> {
  const region = (await canvas.findByRole('region', { name: 'Расширенная статистика' })) as HTMLElement;
  const statsScope = within(region);

  await statsScope.findByText('Всего матчей');
  const kpiValues = Array.from(region.querySelectorAll('.extended-stats-kpi .stat-card__value')).map(
    (node) => node.textContent,
  );
  expect(kpiValues).toEqual(['18', '11', '5', formatPercent(0.6, 'ru')]);
  expect(region.querySelectorAll('.stat-card__delta')).toHaveLength(0);

  // Bar chart: named group, per-bar aria-labels, roving tabindex tooltip on keyboard, sr-only and visible tables.
  const barsGroup = statsScope.getByRole('group', { name: 'Матчи по дням' });
  const bars = within(barsGroup).getAllByRole('button');
  await expect(bars).toHaveLength(3);
  await expect(bars[0]).toHaveAttribute('tabindex', '0');
  await expect(bars[1]).toHaveAttribute('tabindex', '-1');
  expect(bars[0].getAttribute('aria-label')).toMatch(/15 декабря 2026.*Матчи: 4/);
  expect(bars[2].getAttribute('aria-label')).toMatch(/17 декабря 2026.*Матчи: 8/);

  const firstTooltip = bars[0].querySelector('.ui-bar-chart__tooltip') as HTMLElement;
  await userEvent.hover(bars[0]);
  await waitFor(() => expect(firstTooltip).toBeVisible());
  await expect(firstTooltip).toHaveTextContent('Матчи: 4');
  await userEvent.unhover(bars[0]);
  await waitFor(() => expect(firstTooltip).not.toBeVisible());

  const dailyPanel = canvas.getByRole('heading', { name: 'Матчи по дням' }).closest('.ui-panel') as HTMLElement;
  const dailyScope = within(dailyPanel);
  const srBarTable = dailyScope.getByRole('table', { name: 'Матчи по дням', hidden: true });
  expect(srBarTable.querySelectorAll('tbody tr')).toHaveLength(3);

  const dailyToggle = dailyScope.getByRole('button', { name: 'Показать данные таблицей' });
  await userEvent.click(dailyToggle);
  await expect(dailyToggle).toHaveAttribute('aria-expanded', 'true');
  const visibleBarTable = dailyScope.getByRole('table', { name: 'Матчи по дням' });
  await expect(visibleBarTable).toBeVisible();
  await expect(dailyToggle.getAttribute('aria-controls')).toBe(visibleBarTable.id);
  const barTableRows = Array.from(visibleBarTable.querySelectorAll('tbody tr')).map((row) => row.textContent ?? '');
  expect(barTableRows[0]).toContain('15.12.2026');
  expect(barTableRows[0]).toContain('Матчи: 4');
  expect(barTableRows[2]).toContain('17.12.2026');
  expect(barTableRows[2]).toContain('Матчи: 8');

  const hideDailyToggle = dailyScope.getByRole('button', { name: 'Скрыть таблицу данных' });
  await expect(hideDailyToggle).toHaveAttribute('aria-expanded', 'true');
  await userEvent.click(hideDailyToggle);
  await expect(dailyScope.getByRole('button', { name: 'Показать данные таблицей' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(dailyPanel.querySelector('.ui-bar-chart__table-viewport')).toBeNull();

  // Win rate ring: numeric center, text legend list (meaning not color-only), clean rowheader table + visible toggle.
  await expect(region.querySelector('.ui-win-rate-ring__big')?.textContent).toMatch(/^61\s*%$/);
  const legend = statsScope.getByRole('list', { name: 'винрейт' });
  const legendItems = within(legend)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
  expect(legendItems).toEqual(['Победы — 11', 'Поражения — 7']);

  const ringPanel = canvas.getByRole('heading', { name: 'Соотношение' }).closest('.ui-panel') as HTMLElement;
  const ringScope = within(ringPanel);
  const srRingTable = ringScope.getByRole('table', { name: 'винрейт', hidden: true });
  expect(getRowHeaderTexts(srRingTable)).toEqual(['винрейт', 'Победы', 'Поражения']);
  expect(getRowCellTexts(srRingTable)[1]).toBe('11');
  expect(getRowCellTexts(srRingTable)[2]).toBe('7');

  await userEvent.click(ringScope.getByRole('button', { name: 'Показать данные таблицей' }));
  const visibleRingTable = ringScope.getByRole('table', { name: 'винрейт' });
  await expect(visibleRingTable).toBeVisible();
  expect(getRowHeaderTexts(visibleRingTable)).toEqual(['винрейт', 'Победы', 'Поражения']);
  await userEvent.click(ringScope.getByRole('button', { name: 'Скрыть таблицу данных' }));
  expect(ringPanel.querySelector('.ui-win-rate-ring__table-viewport')).toBeNull();

  // Ships sunk: visible label + numeric value in each row plus aria-valuenow and aria-valuetext on progressbar.
  const shipCounts = [24, 18, 7, 3];
  const progressbars = statsScope.getAllByRole('progressbar');
  await expect(progressbars).toHaveLength(4);
  for (const [index, bar] of progressbars.entries()) {
    await expect(bar).toHaveAttribute('aria-valuenow', String(shipCounts[index]));
    await expect(bar).toHaveAttribute('aria-valuetext', `Потоплено кораблей: ${shipCounts[index]}`);
  }
  const shipValues = Array.from(region.querySelectorAll('.ships-sunk-chart__value')).map((node) => node.textContent);
  expect(shipValues).toEqual(['24', '18', '7', '3']);
}

const meta = {
  title: 'Features/Profile/ExtendedStatsContent',
  component: ExtendedStatsContent,
  parameters: {
    extendedStatsStory: {} satisfies ExtendedStatsStoryParameters,
  },
  args: {
    onOpenOnlineLobby: fn(),
  },
  decorators: [
    (Story, context) => {
      const params = (context.parameters.extendedStatsStory ?? {}) as ExtendedStatsStoryParameters;

      return (
        <ExtendedStatsMockProvider stats={params.stats} pending={params.pending} failFirst={params.failFirst}>
          <div style={{ margin: '0 auto', maxWidth: 1120 }}>
            <Story />
          </div>
        </ExtendedStatsMockProvider>
      );
    },
  ],
} satisfies Meta<typeof ExtendedStatsContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  globals: { theme: 'dark', viewport: 'desktop1280' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectRussianChartAlternatives(canvas);
    await waitFor(() => {
      expect(canvas.getByRole('region', { name: 'Расширенная статистика' }).getAttribute('aria-busy')).toBeNull();
    });
  },
};

export const LightDesktop: Story = {
  globals: { theme: 'light', viewport: 'desktop1280' },
  play: async ({ canvasElement }) => {
    await expectRussianChartAlternatives(within(canvasElement));
  },
};

export const MobileDark360: Story = {
  globals: { theme: 'dark', viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectRussianChartAlternatives(canvas);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    });
  },
};

export const MobileLight360: Story = {
  globals: { theme: 'light', viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectRussianChartAlternatives(canvas);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    });
  },
};

export const MobileDark320: Story = {
  globals: { theme: 'dark', viewport: 'mobile320' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectRussianChartAlternatives(canvas);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    });
  },
};

export const MobileLight320: Story = {
  globals: { theme: 'light', viewport: 'mobile320' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectRussianChartAlternatives(canvas);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    });
  },
};

export const LoadingDesktop: Story = {
  parameters: {
    extendedStatsStory: { pending: true } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('status')).toHaveTextContent('Загрузка статистики');
    await expect(canvas.queryByText('Всего матчей')).toBeNull();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

export const LoadingMobileLight: Story = {
  globals: { theme: 'light', viewport: 'mobile360' },
  parameters: {
    extendedStatsStory: { pending: true } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('status')).toHaveTextContent('Загрузка статистики');
    await expect(canvas.queryByRole('progressbar')).toBeNull();
  },
};

export const EmptyDesktop: Story = {
  parameters: {
    extendedStatsStory: { stats: EMPTY_STATS } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/Пока нет матчей для расширенной статистики/);
    await expect(canvas.queryByText('Всего матчей')).toBeNull();
    await expect(canvas.queryByRole('progressbar')).toBeNull();

    await userEvent.click(canvas.getByRole('button', { name: 'Играть онлайн' }));
    await expect(args.onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  },
};

export const EmptyMobileLight: Story = {
  globals: { theme: 'light', viewport: 'mobile360' },
  parameters: {
    extendedStatsStory: { stats: EMPTY_STATS } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/Пока нет матчей для расширенной статистики/);
    await userEvent.click(canvas.getByRole('button', { name: 'Играть онлайн' }));
    await expect(args.onOpenOnlineLobby).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    });
  },
};

export const ErrorAndRetryDesktop: Story = {
  parameters: {
    extendedStatsStory: { failFirst: true } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const alert = await canvas.findByRole('alert');
    await expect(alert).toHaveTextContent(/Не удалось (подключиться к серверу|загрузить статистику)/);
    await expect(canvas.queryByText('Всего матчей')).toBeNull();

    await userEvent.click(within(alert).getByRole('button', { name: 'Повторить' }));

    await canvas.findByText('Всего матчей');
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(canvas.getByRole('group', { name: 'Матчи по дням' })).toBeVisible();
  },
};

export const ErrorMobileLight: Story = {
  globals: { theme: 'light', viewport: 'mobile360' },
  parameters: {
    extendedStatsStory: { failFirst: true } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const alert = await canvas.findByRole('alert');
    await expect(alert).toBeVisible();

    await userEvent.click(within(alert).getByRole('button', { name: 'Повторить' }));

    await canvas.findByText('Всего матчей');
    await expect(canvas.queryByRole('alert')).toBeNull();
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    });
  },
};

export const LongValuesDesktop: Story = {
  parameters: {
    extendedStatsStory: { stats: LONG_VALUES_STATS } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = await canvas.findByRole('region', { name: 'Расширенная статистика' });
    const statsScope = within(region);

    await statsScope.findByText('Всего матчей');
    const kpiValues = Array.from(region.querySelectorAll('.extended-stats-kpi .stat-card__value')).map(
      (node) => node.textContent,
    );
    expect(kpiValues).toEqual([
      formatNumber(1_000_000, 'ru'),
      formatNumber(600_000, 'ru'),
      formatNumber(123_456, 'ru'),
      formatPercent(0.625, 'ru'),
    ]);

    const barsGroup = statsScope.getByRole('group', { name: 'Матчи по дням' });
    await expect(within(barsGroup).getAllByRole('button')).toHaveLength(30);

    const dailyPanel = canvas.getByRole('heading', { name: 'Матчи по дням' }).closest('.ui-panel') as HTMLElement;
    const srTable = within(dailyPanel).getByRole('table', { name: 'Матчи по дням', hidden: true });
    expect(srTable.querySelectorAll('tbody tr')).toHaveLength(30);
    expect(srTable.textContent).toContain('01.11.2026');

    const shipCounts = [50_000, 30_000, 20_000, 10_000];
    const progressbars = statsScope.getAllByRole('progressbar');
    for (const [index, bar] of progressbars.entries()) {
      await expect(bar).toHaveAttribute('aria-valuenow', String(shipCounts[index]));
      await expect(bar).toHaveAttribute(
        'aria-valuetext',
        `Потоплено кораблей: ${formatNumber(shipCounts[index], 'ru')}`,
      );
    }
  },
};

export const LongValuesMobileDark320: Story = {
  globals: { theme: 'dark', viewport: 'mobile320' },
  parameters: {
    extendedStatsStory: { stats: LONG_VALUES_STATS } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей');
    const shipValues = Array.from(canvasElement.querySelectorAll('.ships-sunk-chart__value')).map(
      (node) => node.textContent,
    );
    expect(shipValues).toEqual([
      formatNumber(50_000, 'ru'),
      formatNumber(30_000, 'ru'),
      formatNumber(20_000, 'ru'),
      formatNumber(10_000, 'ru'),
    ]);
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(4);

    const legend = canvas.getByRole('list', { name: 'винрейт' });
    expect(legend.textContent).toContain(formatNumber(600_000, 'ru'));

    const barsGroup = canvas.getByRole('group', { name: 'Матчи по дням' });
    const bars = within(barsGroup).getAllByRole('button');
    await userEvent.hover(bars[bars.length - 3]);
    const nearRightTooltip = bars[bars.length - 3].querySelector('.ui-bar-chart__tooltip') as HTMLElement;
    await waitFor(() => expect(nearRightTooltip).toBeVisible());
    const groupRect = barsGroup.getBoundingClientRect();
    const tooltipRect = nearRightTooltip.getBoundingClientRect();
    expect(tooltipRect.left).toBeGreaterThanOrEqual(groupRect.left - 1);
    expect(tooltipRect.right).toBeLessThanOrEqual(groupRect.right + 1);

    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    });
  },
};

export const LongValuesMobileLight320: Story = {
  globals: { theme: 'light', viewport: 'mobile320' },
  parameters: {
    extendedStatsStory: { stats: LONG_VALUES_STATS } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей');
    const kpiValues = Array.from(canvasElement.querySelectorAll('.extended-stats-kpi .stat-card__value')).map(
      (node) => node.textContent,
    );
    expect(kpiValues[2]).toBe(formatNumber(123_456, 'ru'));
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(4);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    });
  },
};

export const EnglishDarkDesktop: Story = {
  globals: { theme: 'dark', locale: 'en', viewport: 'desktop1280' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = await canvas.findByRole('region', { name: 'Extended statistics' });
    const statsScope = within(region);

    await statsScope.findByText('Total matches');
    await expect(statsScope.getByRole('group', { name: 'Matches by day' })).toBeVisible();
    await expect(statsScope.getByRole('list', { name: 'win rate' })).toBeVisible();

    const dailyPanel = canvas.getByRole('heading', { name: 'Matches by day' }).closest('.ui-panel') as HTMLElement;
    const dailyScope = within(dailyPanel);
    await userEvent.click(dailyScope.getByRole('button', { name: 'Show data table' }));
    const visibleTable = dailyScope.getByRole('table', { name: 'Matches by day' });
    await expect(visibleTable).toBeVisible();
    expect(visibleTable.textContent).toContain('Date');
    expect(visibleTable.textContent).toContain('Matches: 4');

    for (const [index, bar] of statsScope.getAllByRole('progressbar').entries()) {
      const expectedCounts = [24, 18, 7, 3];
      await expect(bar).toHaveAttribute('aria-valuetext', `Sunk ships: ${expectedCounts[index]}`);
    }
  },
};

export const EnglishLightMobileLongValues: Story = {
  globals: { theme: 'light', locale: 'en', viewport: 'mobile320' },
  parameters: {
    extendedStatsStory: { stats: LONG_VALUES_STATS } satisfies ExtendedStatsStoryParameters,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = await canvas.findByRole('region', { name: 'Extended statistics' });
    const statsScope = within(region);

    await statsScope.findByText('Total matches');
    const kpiValues = Array.from(region.querySelectorAll('.extended-stats-kpi .stat-card__value')).map(
      (node) => node.textContent,
    );
    expect(kpiValues[0]).toBe(formatNumber(1_000_000, 'en'));
    await expect(statsScope.getAllByRole('progressbar')).toHaveLength(4);
    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    });
  },
};
