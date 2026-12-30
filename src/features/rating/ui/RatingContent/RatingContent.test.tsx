import type { AuthUser } from '@/features/auth';

import { ApiError } from '@/shared/api';
import { I18nTestProvider } from '@/test/authTestUtils';
import { makeRatingListResult, makeRatingMe, makeRatingRow } from '@/test/fixtures';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RatingListParams, RatingListResult } from '../../model';

import { RatingContent } from './RatingContent';

const ratingMocks = vi.hoisted(() => ({
  useRatingQuery: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: {
    id: 'user-1',
    email: 'alice@example.com',
    displayName: 'Alice',
    emailVerified: true,
  } as AuthUser | null,
}));

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    useRatingQuery: ratingMocks.useRatingQuery,
  };
});

vi.mock('@/features/auth/model/useAuth', () => ({
  useAuth: () => ({ user: authState.user }),
}));

interface QueryMockState {
  data?: RatingListResult;
  error: Error | null;
  isLoading: boolean;
  refetch: ReturnType<typeof vi.fn>;
}

function makeQueryState(overrides: Partial<QueryMockState> = {}): QueryMockState {
  return {
    data: undefined,
    error: null,
    isLoading: false,
    refetch: vi.fn(),
    ...overrides,
  };
}

function renderContent(onPlayOnline = vi.fn()) {
  render(
    <I18nTestProvider>
      <RatingContent onPlayOnline={onPlayOnline} />
    </I18nTestProvider>,
  );

  return onPlayOnline;
}

function getLastParams(): RatingListParams {
  const lastCall = ratingMocks.useRatingQuery.mock.calls.at(-1);
  return lastCall?.[0] as RatingListParams;
}

describe('RatingContent', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authState.user = {
      id: 'user-1',
      email: 'alice@example.com',
      displayName: 'Alice',
      emailVerified: true,
    };
    ratingMocks.useRatingQuery.mockReturnValue(
      makeQueryState({
        data: makeRatingListResult({ pagination: { page: 1, limit: 100, total: 10, totalPages: 1 } }),
      }),
    );
  });

  it('shows loading status and requests first page with supported default limit', () => {
    ratingMocks.useRatingQuery.mockReturnValue(makeQueryState({ isLoading: true }));

    renderContent();

    expect(screen.getByRole('status').textContent).toBe('Загрузка рейтинга…');
    expect(getLastParams()).toEqual({ page: 1, limit: 100 });
  });

  it('renders top-3 podium, remaining rows via LeaderboardRow and current user card without fake data', () => {
    renderContent();

    expect(screen.getByRole('heading', { name: 'Ваша позиция' })).toBeTruthy();
    const podium = screen.getByRole('list', { name: 'Три лучших игрока' });
    const podiumItems = within(podium).getAllByRole('listitem');
    expect(podiumItems).toHaveLength(3);
    expect(within(podiumItems[0]).getByText('Адмирал_Х')).toBeTruthy();
    expect(within(podiumItems[1]).getByText('Морской_Волк')).toBeTruthy();
    expect(within(podiumItems[2]).getByText('Капитан_Немо')).toBeTruthy();

    const table = screen.getByRole('list', { name: 'Таблица рейтинга' });
    const rows = within(table).getAllByRole('listitem');
    expect(rows).toHaveLength(7);
    expect(within(rows[0]).getByText('Боцман')).toBeTruthy();

    const myRow = rows.find((row) => row.getAttribute('aria-current') === 'true');
    expect(myRow).toBeDefined();
    expect(myRow && within(myRow).getByText('Alice')).toBeTruthy();
    expect(myRow && within(myRow).getByText('Вы')).toBeTruthy();
    expect(myRow?.className).toContain('ui-leaderboard-row--me');

    expect(screen.getByText('Игроков в рейтинге: 10')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Сезон' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Неделя' })).toBeNull();
    expect(screen.queryByText('Серия')).toBeNull();
  });

  it('marks current user on podium when user is in top-3', () => {
    ratingMocks.useRatingQuery.mockReturnValue(
      makeQueryState({
        data: makeRatingListResult({
          items: [
            makeRatingRow({
              rank: 1,
              userId: 'user-1',
              displayName: 'Alice',
              rating: 2400,
              wins: 2,
              losses: 1,
              matchesPlayed: 3,
            }),
            makeRatingRow({
              rank: 2,
              userId: 'u2',
              displayName: 'Второй',
              rating: 2200,
              wins: 1,
              losses: 2,
              matchesPlayed: 3,
            }),
          ],
          me: makeRatingMe({ rank: 1, rating: 2400, wins: 2, losses: 1, matchesPlayed: 3 }),
        }),
      }),
    );

    renderContent();

    const podium = screen.getByRole('list', { name: 'Три лучших игрока' });
    expect(within(podium).getByText('Вы')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Таблица рейтинга' })).toBeNull();
  });

  it('renders remaining rows below podium when items have ranks outside top-3', () => {
    ratingMocks.useRatingQuery.mockReturnValue(
      makeQueryState({
        data: makeRatingListResult({
          items: [
            makeRatingRow({ rank: 1, userId: 'u1', displayName: 'Первый' }),
            makeRatingRow({ rank: 2, userId: 'u2', displayName: 'Второй' }),
            makeRatingRow({ rank: 4, userId: 'user-1', displayName: 'Alice' }),
          ],
        }),
      }),
    );

    renderContent();

    expect(screen.getByRole('list', { name: 'Таблица рейтинга' })).toBeTruthy();
  });

  it('renders nothing when query has neither data nor loading nor error', () => {
    ratingMocks.useRatingQuery.mockReturnValue(makeQueryState());
    const { container } = render(
      <I18nTestProvider>
        <RatingContent onPlayOnline={vi.fn()} />
      </I18nTestProvider>,
    );

    expect(container.firstElementChild).toBeNull();
  });

  it('shows error alert and retries on button click', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    ratingMocks.useRatingQuery.mockReturnValue(makeQueryState({ error: new ApiError('Network down', 0), refetch }));

    renderContent();

    expect(screen.getByRole('alert').textContent).toContain('Не удалось подключиться к серверу');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows empty leaderboard state with online play CTA and no fake podium', async () => {
    const user = userEvent.setup();
    ratingMocks.useRatingQuery.mockReturnValue(
      makeQueryState({
        data: makeRatingListResult({
          items: [],
          pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
          me: { ranked: false, rank: null, rating: null, wins: 0, losses: 0, matchesPlayed: 0 },
        }),
      }),
    );

    const onPlayOnline = renderContent();

    expect(screen.getByText(/В рейтинге пока нет игроков/)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Три лучших игрока' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Играть онлайн' }));
    expect(onPlayOnline).toHaveBeenCalledTimes(1);
  });

  it('shows unranked me card without fake 1000 rating when user has no RatingState yet', async () => {
    const user = userEvent.setup();
    ratingMocks.useRatingQuery.mockReturnValue(
      makeQueryState({
        data: makeRatingListResult({
          me: { ranked: false, rank: null, rating: null, wins: 3, losses: 2, matchesPlayed: 5 },
        }),
      }),
    );

    const onPlayOnline = renderContent();
    const meSection = screen.getByRole('region', { name: 'Ваша позиция' });

    expect(within(meSection).getByText('Вы ещё не в рейтинге')).toBeTruthy();
    expect(within(meSection).queryByText('1 000')).toBeNull();
    expect(within(meSection).queryByText('1000')).toBeNull();

    await user.click(within(meSection).getByRole('button', { name: 'Играть онлайн' }));
    expect(onPlayOnline).toHaveBeenCalledTimes(1);
  });

  it('handles current user outside top-100 with jump to their page', async () => {
    const user = userEvent.setup();
    const pageTwoItems = [
      makeRatingRow({ rank: 101, userId: 'u101', displayName: 'Игрок 101' }),
      makeRatingRow({ rank: 145, userId: 'user-1', displayName: 'Alice' }),
    ];
    ratingMocks.useRatingQuery.mockImplementation(({ page }: RatingListParams) =>
      page === 1
        ? makeQueryState({
            data: makeRatingListResult({
              items: [
                makeRatingRow({ rank: 1, userId: 'other-1', displayName: 'Первый' }),
                makeRatingRow({ rank: 2, userId: 'other-2', displayName: 'Второй' }),
              ],
              pagination: { page: 1, limit: 100, total: 250, totalPages: 3 },
              me: makeRatingMe({ rank: 145, rating: 1200 }),
            }),
          })
        : makeQueryState({
            data: makeRatingListResult({
              items: pageTwoItems,
              pagination: { page: 2, limit: 100, total: 250, totalPages: 3 },
              me: makeRatingMe({ rank: 145, rating: 1200 }),
            }),
          }),
    );

    renderContent();

    const meSection = screen.getByRole('region', { name: 'Ваша позиция' });
    expect(within(meSection).getByText('Ваше место (145) на другой странице таблицы')).toBeTruthy();

    await user.click(within(meSection).getByRole('button', { name: 'К моей позиции' }));

    expect(getLastParams()).toEqual({ page: 2, limit: 100 });
    expect(screen.queryByRole('list', { name: 'Три лучших игрока' })).toBeNull();
    const table = screen.getByRole('list', { name: 'Таблица рейтинга' });
    expect(within(table).getAllByRole('listitem')).toHaveLength(2);
    expect(within(meSection).getByText('Вы показаны на текущей странице рейтинга')).toBeTruthy();
  });

  it('paginates via pagination buttons and handles out-of-range page with reset button', async () => {
    const user = userEvent.setup();
    ratingMocks.useRatingQuery.mockImplementation(({ page }: RatingListParams) => {
      if (page === 2) {
        return makeQueryState({
          data: makeRatingListResult({
            items: [],
            pagination: { page: 2, limit: 100, total: 150, totalPages: 2 },
          }),
        });
      }

      return makeQueryState({
        data: makeRatingListResult({
          pagination: { page: 1, limit: 100, total: 150, totalPages: 2 },
        }),
      });
    });

    renderContent();

    const pagination = screen.getByRole('navigation', { name: 'Страницы рейтинга' });
    await user.click(within(pagination).getByRole('button', { name: 'Следующая страница' }));

    expect(getLastParams()).toEqual({ page: 2, limit: 100 });
    expect(screen.getByText('На этой странице нет игроков. Выберите другую страницу.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'На первую страницу' }));
    expect(getLastParams()).toEqual({ page: 1, limit: 100 });
    expect(screen.getByRole('list', { name: 'Таблица рейтинга' })).toBeTruthy();
  });

  it('works without authenticated user info (guest context) without crashing', () => {
    authState.user = null;
    renderContent();

    expect(screen.getByRole('list', { name: 'Таблица рейтинга' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Ваша позиция' })).toBeTruthy();
  });
});
