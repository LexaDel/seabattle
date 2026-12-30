import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { makeBoardView, makeMatchDetail, makeMatchSummary, makeParticipantBlock } from '@/test/fixtures';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import type { MatchDetail, MatchSummary } from '../../model';

import { HistoryContent } from './HistoryContent';

const STORY_TOKENS = { accessToken: 'story-access', refreshToken: 'story-refresh' };

const DEFAULT_ITEMS: MatchSummary[] = [
  makeMatchSummary(),
  makeMatchSummary({
    id: 'match-2',
    result: 'loss',
    opponent: { userId: 'opponent-2', displayName: 'Морской_Волк' },
    finishedAt: '2026-12-16T21:47:00.000Z',
    shots: 41,
    hits: 15,
    misses: 26,
    accuracy: 15 / 41,
    rating: { before: 1520, after: 1505, delta: -15 },
  }),
  makeMatchSummary({
    id: 'match-3',
    status: 'FORFEITED',
    result: 'loss',
    opponent: { userId: 'opponent-3', displayName: 'Капитан_Немо' },
    finishedAt: '2026-12-15T19:02:00.000Z',
    shots: 0,
    hits: 0,
    misses: 0,
    accuracy: null,
    rating: null,
  }),
];

const PAGINATED_ITEMS: MatchSummary[] = Array.from({ length: 25 }, (_, index) =>
  makeMatchSummary({
    id: `match-${index + 1}`,
    result: index % 2 === 0 ? 'win' : 'loss',
    opponent: { userId: `opponent-${index + 1}`, displayName: `Соперник ${index + 1}` },
    rating: { before: 1500, after: 1500 + (index % 2 === 0 ? 12 : -12), delta: index % 2 === 0 ? 12 : -12 },
  }),
);

const LONG_NAME_ITEMS: MatchSummary[] = [
  makeMatchSummary({
    id: 'match-long-1',
    opponent: {
      userId: 'opponent-long-1',
      displayName: 'ОченьДлинноеИмяСоперникаДляПроверкиПереносаСтроки',
    },
  }),
  makeMatchSummary({
    id: 'match-long-2',
    result: 'loss',
    opponent: {
      userId: 'opponent-long-2',
      displayName: 'AnotherExtremelyLongOpponentNameForWrappingChecks',
    },
  }),
];

const DETAIL = makeMatchDetail({
  boards: {
    own: makeBoardView({
      cells: [
        { x: 0, y: 0, state: 'empty', shipId: 1 },
        { x: 0, y: 1, state: 'empty', shipId: 1 },
        { x: 1, y: 0, state: 'empty', shipId: 2 },
        { x: 2, y: 2, state: 'miss', shipId: null },
        { x: 3, y: 3, state: 'hit', shipId: 3 },
        { x: 4, y: 4, state: 'sunk', shipId: 4 },
      ],
    }),
    opponent: makeBoardView({
      cells: [
        { x: 0, y: 0, state: 'miss', shipId: null },
        { x: 2, y: 3, state: 'sunk', shipId: 1 },
      ],
    }),
  },
});

const AI_DETAIL = makeMatchDetail({
  mode: 'AI',
  aiDifficulty: 'medium',
  rating: null,
  opponent: makeParticipantBlock({
    userId: null,
    displayName: 'computer',
    result: 'loss',
    rating: null,
    dataAvailability: { shots: true, shipStats: true, boards: true, rating: false },
  }),
});

const AI_ITEMS: MatchSummary[] = [
  makeMatchSummary({
    id: 'ai-medium-1',
    mode: 'AI',
    aiDifficulty: 'medium',
    result: 'win',
    opponent: { userId: null, displayName: 'computer' },
    rating: null,
  }),
  makeMatchSummary({
    id: 'ai-easy-1',
    mode: 'AI',
    aiDifficulty: 'easy',
    result: 'loss',
    opponent: { userId: null, displayName: 'computer' },
    rating: null,
    shots: 28,
    hits: 10,
    misses: 18,
    accuracy: 10 / 28,
  }),
];

const UNAVAILABLE = { shots: false, shipStats: false, boards: false, rating: false };
const LEGACY_BLOCK = makeParticipantBlock({
  shots: null,
  hits: null,
  misses: null,
  accuracy: null,
  rating: null,
  shipStats: null,
  dataAvailability: UNAVAILABLE,
});
const LEGACY_DETAIL = makeMatchDetail({
  status: 'FORFEITED',
  shots: 0,
  hits: 0,
  misses: 0,
  accuracy: null,
  rating: null,
  durationSec: null,
  dataAvailability: UNAVAILABLE,
  you: LEGACY_BLOCK,
  opponent: makeParticipantBlock({
    ...LEGACY_BLOCK,
    userId: 'opponent-1',
    displayName: 'Адмирал_Х',
    result: 'loss',
  }),
  boards: { own: null, opponent: null },
});

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const HistoryMockProvider: FC<{
  items: MatchSummary[];
  detail: MatchDetail;
  failFirstList?: boolean;
  pendingList?: boolean;
  children: ReactNode;
}> = ({ items, detail, failFirstList = false, pendingList = false, children }) => {
  const { setTokens, clearTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);
    let listFailed = false;

    const cleanupFetchMock = installStoryFetchMock(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(url, window.location.origin);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (parsed.pathname === '/api/v1/matches' && method === 'GET') {
        if (pendingList) {
          return new Promise<Response>(() => {});
        }

        if (failFirstList && !listFailed) {
          listFailed = true;
          throw new TypeError('Failed to fetch');
        }

        await new Promise((resolve) => setTimeout(resolve, 30));
        const resultFilter = parsed.searchParams.get('result');
        const opponent = (parsed.searchParams.get('opponent') ?? '').toLowerCase();
        const filtered = items.filter(
          (item) =>
            (resultFilter === null || item.result === resultFilter) &&
            (opponent.length === 0 || item.opponent.displayName.toLowerCase().includes(opponent)),
        );
        const page = Math.max(1, Number(parsed.searchParams.get('page') ?? '1'));
        const limit = Math.max(1, Number(parsed.searchParams.get('limit') ?? '20'));
        const total = filtered.length;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
        const start = (page - 1) * limit;

        return jsonResponse({
          items: filtered.slice(start, start + limit),
          pagination: { page, limit, total, totalPages },
        });
      }

      if (parsed.pathname.startsWith('/api/v1/matches/') && method === 'GET') {
        await new Promise((resolve) => setTimeout(resolve, 30));
        const id = decodeURIComponent(parsed.pathname.split('/').pop() ?? '');
        const matchItem = items.find((item) => item.id === id);
        const baseDetail = matchItem?.mode === 'AI' ? AI_DETAIL : detail;
        return jsonResponse({ ...baseDetail, id });
      }

      return null;
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      } else {
        clearTokens();
      }
    };
  }, [items, detail, failFirstList, pendingList, setTokens, clearTokens]);

  return <>{children}</>;
};

const meta = {
  title: 'Features/History/HistoryContent',
  component: HistoryContent,
  decorators: [
    (Story, context) => (
      <HistoryMockProvider
        items={(context.parameters.historyItems as MatchSummary[] | undefined) ?? DEFAULT_ITEMS}
        detail={(context.parameters.historyDetail as MatchDetail | undefined) ?? DETAIL}
        failFirstList={Boolean(context.parameters.historyFailFirstList)}
        pendingList={Boolean(context.parameters.historyPendingList)}
      >
        <div style={{ maxWidth: 760 }}>
          <Story />
        </div>
      </HistoryMockProvider>
    ),
  ],
} satisfies Meta<typeof HistoryContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Всего матчей: 3');
    await expect(canvas.getByRole('table', { name: 'Список матчей' })).toBeVisible();
    await expect(canvas.getByText('Морской_Волк')).toBeVisible();
    await expect(canvas.getByText('Сдача')).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'Поражения' }));
    await expect(await canvas.findByText('Всего матчей: 2')).toBeVisible();
    await expect(canvas.getByText('Морской_Волк')).toBeVisible();
    await expect(canvas.getByText('Сдача')).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'Все' }));
    await expect(await canvas.findByText('Всего матчей: 3')).toBeVisible();
  },
};

export const Light: Story = {
  globals: { theme: 'light' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Всего матчей: 3');
    await expect(canvas.getByRole('table', { name: 'Список матчей' })).toBeVisible();
  },
};

export const Loading: Story = {
  parameters: {
    historyPendingList: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByRole('status')).toHaveTextContent('Загрузка истории матчей');
  },
};

export const Empty: Story = {
  parameters: {
    historyItems: [],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText('Сыгранных матчей пока нет.')).toBeVisible();
    await expect(canvas.queryByRole('table')).toBeNull();
  },
};

export const ErrorAndRetry: Story = {
  parameters: {
    historyFailFirstList: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
    await userEvent.click(canvas.getByRole('button', { name: 'Повторить' }));

    await expect(await canvas.findByText('Всего матчей: 3')).toBeVisible();
    await expect(canvas.getByRole('table', { name: 'Список матчей' })).toBeVisible();
  },
};

export const SearchAndResetFilters: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей: 3');

    const search = canvas.getByLabelText('Поиск по сопернику');
    await userEvent.type(search, '  Волк  ');

    await waitFor(
      () => {
        expect(canvas.getByText('Всего матчей: 1')).toBeVisible();
      },
      { timeout: 3000 },
    );
    await expect(canvas.getByText('Морской_Волк')).toBeVisible();

    await userEvent.clear(search);
    await userEvent.type(canvas.getByLabelText('Поиск по сопернику'), 'Нет такого');

    await expect(await canvas.findByText('Матчей по выбранным фильтрам не найдено.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Сбросить фильтры' }));

    await expect(await canvas.findByText('Всего матчей: 3')).toBeVisible();
    await expect(canvas.getByLabelText('Поиск по сопернику')).toHaveValue('');
  },
};

export const Pagination: Story = {
  parameters: {
    historyItems: PAGINATED_ITEMS,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей: 25');

    const nav = canvas.getByRole('navigation', { name: 'Страницы истории матчей' });
    await expect(within(nav).getByRole('button', { name: 'Предыдущая страница' })).toBeDisabled();

    await userEvent.click(within(nav).getByRole('button', { name: 'Страница 2' }));

    await expect(await canvas.findByText('Соперник 21')).toBeVisible();
    const nextNav = canvas.getByRole('navigation', { name: 'Страницы истории матчей' });
    await expect(within(nextNav).getByRole('button', { name: 'Страница 2' })).toHaveAttribute('aria-current', 'page');
    await expect(within(nextNav).getByRole('button', { name: 'Следующая страница' })).toBeDisabled();
  },
};

export const DetailDesktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей: 3');

    await userEvent.click(canvas.getAllByRole('button', { name: /Детали матча/ })[0]);

    const dialog = await within(document.body).findByRole('dialog', { name: 'Детали матча' });
    const modal = within(dialog);
    await expect(await modal.findByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
    await expect(modal.getByRole('heading', { name: 'Ваше поле' })).toBeVisible();
    await expect(modal.getByRole('heading', { name: 'Поле соперника' })).toBeVisible();
    await expect(modal.getByText('12:00')).toBeVisible();
    await expect(modal.getAllByText('Размер 1: 4')[0]).toBeVisible();
    expect(dialog.querySelectorAll('.history__board .seabattle-field')).toHaveLength(2);

    await userEvent.click(modal.getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => {
      expect(within(document.body).queryByRole('dialog')).toBeNull();
    });
  },
};

export const LegacyDetail: Story = {
  parameters: {
    historyDetail: LEGACY_DETAIL,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей: 3');

    await userEvent.click(canvas.getAllByRole('button', { name: /Детали матча/ })[0]);

    const dialog = await within(document.body).findByRole('dialog', { name: 'Детали матча' });
    const modal = within(dialog);
    await expect(await modal.findByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
    await expect(modal.getAllByText('Статистика ходов недоступна')).toHaveLength(2);
    await expect(modal.getAllByText('Рейтинг недоступен')).toHaveLength(2);
    await expect(modal.getAllByText('Данных о кораблях нет')).toHaveLength(2);
    await expect(modal.getAllByText('Снимок поля недоступен')).toHaveLength(2);
  },
};

export const LongNamesDesktop: Story = {
  parameters: {
    historyItems: LONG_NAME_ITEMS,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Всего матчей: 2');
    await expect(canvas.getByText('ОченьДлинноеИмяСоперникаДляПроверкиПереносаСтроки')).toBeVisible();
    await expect(canvas.getByText('AnotherExtremelyLongOpponentNameForWrappingChecks')).toBeVisible();
  },
};

export const MobileCards: Story = {
  globals: { viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей: 3');

    await expect(canvas.queryByRole('table')).toBeNull();
    await expect(canvas.getByRole('list', { name: 'Список матчей' })).toBeVisible();

    await userEvent.click(canvas.getAllByRole('button', { name: /Детали матча/ })[0]);

    const dialog = await within(document.body).findByRole('dialog', { name: 'Детали матча' });
    const modal = within(dialog);
    await expect(await modal.findByRole('heading', { name: 'Ваше поле' })).toBeVisible();
    expect(dialog.querySelectorAll('.history__board .seabattle-field')).toHaveLength(2);
  },
};

export const MobileLongNames320: Story = {
  globals: { viewport: 'mobile320' },
  parameters: {
    historyItems: LONG_NAME_ITEMS,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Всего матчей: 2');
    await expect(canvas.getByRole('list', { name: 'Список матчей' })).toBeVisible();
    await expect(canvas.getByText('ОченьДлинноеИмяСоперникаДляПроверкиПереносаСтроки')).toBeVisible();
  },
};

export const LightMobileCards: Story = {
  globals: { theme: 'light', viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Всего матчей: 3');
    await expect(canvas.getByRole('list', { name: 'Список матчей' })).toBeVisible();
  },
};

export const WithAiMatches: Story = {
  parameters: {
    historyItems: AI_ITEMS,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Всего матчей: 2');
    const table = canvas.getByRole('table', { name: 'Список матчей' });
    await expect(within(table).getByText('ИИ «Средне»')).toBeVisible();
    await expect(within(table).getAllByText('Тренировка')).toHaveLength(2);

    await userEvent.click(within(table).getByRole('button', { name: /ИИ «Средне»/ }));

    const dialog = await within(document.body).findByRole('dialog', { name: 'Детали матча' });
    const modal = within(dialog);
    await expect(await modal.findByRole('heading', { name: 'Показатели игроков' })).toBeVisible();
    await expect(modal.getAllByText('ИИ «Средне»').length).toBeGreaterThanOrEqual(2);
  },
};
