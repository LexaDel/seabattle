import type { RatingMe, RatingRow } from '@/features/rating';
import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { AUTH_USER_FIXTURE } from '@/test/fixtures';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { RatingContent } from './RatingContent';

const STORY_TOKENS = { accessToken: 'rating-story-access', refreshToken: 'rating-story-refresh' };

const LONG_NAMES = [
  'ОченьДлинноеИмяКапитанаПервогоРангаДляПроверкиПереноса',
  'AnotherExtremelyLongUnbrokenPlayerNameForMobileOverflowCheck',
  'АдмиралФлотаСоветскогоСоюзаСОченьДлиннымПозывным',
  'Капитан_Первого_Ранга_С_Невероятно_Длинным_Позывным_Флота',
  'CommanderOfTheLongestPossibleSubmarineFleetEverCreated',
  'ОченьДлинноеИмяШестогоМестаБезПробеловВнутриСтроки',
];

interface StoryDatasetOptions {
  totalPlayers: number;
  meRank: number | null;
  longNames: boolean;
}

function buildRows({ totalPlayers, meRank, longNames }: StoryDatasetOptions): RatingRow[] {
  return Array.from({ length: totalPlayers }, (_, index) => {
    const rank = index + 1;
    const baseNames = ['Адмирал_Х', 'Морской_Волк', 'Капитан_Немо'];
    const isMe = meRank !== null && rank === meRank;
    const longName = longNames && rank <= LONG_NAMES.length ? LONG_NAMES[rank - 1] : undefined;
    const displayName = longName ?? (isMe ? AUTH_USER_FIXTURE.displayName : (baseNames[rank - 1] ?? `Капитан ${rank}`));
    const userId = isMe ? AUTH_USER_FIXTURE.id : `story-player-${rank}`;
    const rating = 3200 - index * 9;
    const matchesPlayed = 150 + (rank % 7) * 10;
    const wins = Math.round(matchesPlayed * (0.7 - (rank % 20) * 0.01));
    const losses = matchesPlayed - wins;

    return { rank, userId, displayName, rating, wins, losses, matchesPlayed };
  });
}

function buildMe(meRank: number | null, rows: RatingRow[]): RatingMe {
  if (meRank === null) {
    return { ranked: false, rank: null, rating: null, wins: 4, losses: 6, matchesPlayed: 10 };
  }

  const row = rows.find((item) => item.rank === meRank);

  if (!row) {
    return { ranked: false, rank: null, rating: null, wins: 0, losses: 0, matchesPlayed: 0 };
  }

  return {
    ranked: true,
    rank: row.rank,
    rating: row.rating,
    wins: row.wins,
    losses: row.losses,
    matchesPlayed: row.matchesPlayed,
  };
}

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface RatingMockProviderProps {
  totalPlayers?: number;
  meRank?: number | null;
  empty?: boolean;
  pending?: boolean;
  failFirst?: boolean;
  longNames?: boolean;
  children: ReactNode;
}

const RatingMockProvider: FC<RatingMockProviderProps> = ({
  totalPlayers = 250,
  meRank = 8,
  empty = false,
  pending = false,
  failFirst = false,
  longNames = false,
  children,
}) => {
  const { setTokens, clearTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);
    const rows = empty ? [] : buildRows({ totalPlayers, meRank, longNames });
    const me = buildMe(meRank, rows);
    let failed = false;

    const cleanupFetchMock = installStoryFetchMock(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(url, window.location.origin);

      if (parsed.pathname !== '/api/v1/rating') {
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

      const page = Math.max(1, Number(parsed.searchParams.get('page') ?? '1'));
      const limit = Math.max(1, Number(parsed.searchParams.get('limit') ?? '100'));
      const total = rows.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const start = (page - 1) * limit;

      return jsonResponse({
        items: rows.slice(start, start + limit),
        pagination: { page, limit, total, totalPages },
        me,
      });
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      } else {
        clearTokens();
      }
    };
  }, [totalPlayers, meRank, empty, pending, failFirst, longNames, setTokens, clearTokens]);

  return <>{children}</>;
};

interface StoryParameters {
  totalPlayers?: number;
  meRank?: number | null;
  empty?: boolean;
  pending?: boolean;
  failFirst?: boolean;
  longNames?: boolean;
}

const meta = {
  title: 'Features/Rating/RatingContent',
  component: RatingContent,
  parameters: {
    // a11y is checked in postVisit of .storybook/test-runner.ts via axe-playwright;
    // disabling addon-a11y's duplicate afterEach axe.run avoids concurrent axe runs.
    a11y: { test: 'off' },
    auth: { user: AUTH_USER_FIXTURE },
    ratingStory: {
      totalPlayers: 250,
      meRank: 8,
    } satisfies StoryParameters,
  },
  args: {
    onPlayOnline: fn(),
  },
  decorators: [
    (Story, context) => {
      const params = (context.parameters.ratingStory ?? {}) as StoryParameters;

      return (
        <RatingMockProvider
          totalPlayers={params.totalPlayers ?? 250}
          meRank={params.meRank === undefined ? 8 : params.meRank}
          empty={params.empty ?? false}
          pending={params.pending ?? false}
          failFirst={params.failFirst ?? false}
          longNames={params.longNames ?? false}
        >
          <div style={{ maxWidth: 960, margin: '0 auto' }}>
            <Story />
          </div>
        </RatingMockProvider>
      );
    },
  ],
} satisfies Meta<typeof RatingContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Игроков в рейтинге: 250');

    const podium = canvas.getByRole('list', { name: 'Три лучших игрока' });
    await expect(within(podium).getAllByRole('listitem')).toHaveLength(3);
    await expect(within(podium).getByText('Адмирал_Х')).toBeVisible();

    const table = canvas.getByRole('list', { name: 'Таблица рейтинга' });
    await expect(within(table).getAllByRole('listitem')).toHaveLength(97);

    const meRow = table.querySelector('.ui-leaderboard-row--me');
    await expect(meRow).not.toBeNull();

    await userEvent.click(canvas.getByRole('button', { name: 'Следующая страница' }));

    await expect(await canvas.findByText('Капитан 101')).toBeVisible();
    await expect(canvas.queryByRole('list', { name: 'Три лучших игрока' })).toBeNull();

    const secondPageNav = canvas.getByRole('navigation', { name: 'Страницы рейтинга' });
    await expect(within(secondPageNav).getByRole('button', { name: 'Страница 2' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await userEvent.click(canvas.getByRole('button', { name: 'К моей позиции' }));
    await canvas.findByRole('list', { name: 'Три лучших игрока' });
    await expect(canvas.getByText('Вы показаны на текущей странице рейтинга')).toBeVisible();
    await expect(args.onPlayOnline).not.toHaveBeenCalled();
  },
};

export const Light: Story = {
  globals: { theme: 'light' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Игроков в рейтинге: 250');
    await expect(canvas.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
    await expect(canvas.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();
  },
};

export const MeInTopThree: Story = {
  parameters: {
    ratingStory: { meRank: 1 },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const podium = await canvas.findByRole('list', { name: 'Три лучших игрока' });

    await expect(within(podium).getByText('Вы')).toBeVisible();
    await expect(canvas.getByText('Вы показаны на текущей странице рейтинга')).toBeVisible();
  },
};

export const MeOutsideTop100: Story = {
  parameters: {
    ratingStory: { meRank: 145 },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Ваше место (145) на другой странице таблицы');
    await userEvent.click(canvas.getByRole('button', { name: 'К моей позиции' }));

    await canvas.findByText('Вы показаны на текущей странице рейтинга');
    const table = canvas.getByRole('list', { name: 'Таблица рейтинга' });
    const currentRow = table.querySelector('.ui-leaderboard-row--me');
    await expect(currentRow).not.toBeNull();
    await expect(canvas.queryByRole('list', { name: 'Три лучших игрока' })).toBeNull();
  },
};

export const UnrankedMe: Story = {
  parameters: {
    ratingStory: { meRank: null },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Вы ещё не в рейтинге');
    const meCard = canvas.getByRole('region', { name: 'Ваша позиция' });
    await expect(within(meCard).queryByText('1 000')).toBeNull();

    await userEvent.click(within(meCard).getByRole('button', { name: 'Играть онлайн' }));
    await expect(args.onPlayOnline).toHaveBeenCalledTimes(1);
  },
};

export const Loading: Story = {
  parameters: {
    ratingStory: { pending: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('status')).toHaveTextContent('Загрузка рейтинга');
  },
};

export const Empty: Story = {
  parameters: {
    ratingStory: { empty: true, meRank: null },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await canvas.findByText(/В рейтинге пока нет игроков/);
    await expect(canvas.queryByRole('list')).toBeNull();

    await userEvent.click(canvas.getByRole('button', { name: 'Играть онлайн' }));
    await expect(args.onPlayOnline).toHaveBeenCalledTimes(1);
  },
};

export const ErrorAndRetry: Story = {
  parameters: {
    ratingStory: { failFirst: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
    await userEvent.click(canvas.getByRole('button', { name: 'Повторить' }));

    await expect(await canvas.findByText('Игроков в рейтинге: 250')).toBeVisible();
  },
};

export const LongNamesMobile320: Story = {
  globals: { viewport: 'mobile320' },
  parameters: {
    ratingStory: { longNames: true, totalPlayers: 12, meRank: 4 },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Игроков в рейтинге: 12');
    await expect(canvas.getByText(LONG_NAMES[0])).toBeVisible();
    await expect(canvas.getByText(LONG_NAMES[1])).toBeVisible();

    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    });
  },
};

export const MobileDark360: Story = {
  globals: { theme: 'dark', viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Игроков в рейтинге: 250');
    await expect(canvas.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
    await expect(canvas.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();

    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    });
  },
};

export const Tablet768: Story = {
  globals: { viewport: 'tabletPortrait' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Игроков в рейтинге: 250');
    await expect(canvas.getByRole('list', { name: 'Таблица рейтинга' })).toBeVisible();

    await waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(768);
    });
  },
};
