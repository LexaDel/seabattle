import { ApiError } from '@/shared/api';
import { I18nTestProvider } from '@/test/authTestUtils';
import { makeMatchDetail, makeMatchListResult, makeMatchSummary } from '@/test/fixtures';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MatchListFilters, MatchListResult } from '../../model';

import { formatMatchDate } from '../../model';
import { HistoryContent } from './HistoryContent';

const historyMocks = vi.hoisted(() => ({
  useMatchHistoryQuery: vi.fn(),
  useMatchDetailQuery: vi.fn(),
}));

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    useMatchHistoryQuery: historyMocks.useMatchHistoryQuery,
    useMatchDetailQuery: historyMocks.useMatchDetailQuery,
  };
});

interface QueryMockState<T> {
  data?: T;
  error: Error | null;
  isLoading: boolean;
  refetch: ReturnType<typeof vi.fn>;
}

function makeQueryState<T>(overrides: Partial<QueryMockState<T>> = {}): QueryMockState<T> {
  return {
    data: undefined,
    error: null,
    isLoading: false,
    refetch: vi.fn(),
    ...overrides,
  };
}

function renderContent() {
  return render(
    <I18nTestProvider>
      <HistoryContent />
    </I18nTestProvider>,
  );
}

function getLastFilters(): MatchListFilters {
  const lastCall = historyMocks.useMatchHistoryQuery.mock.calls.at(-1);
  return lastCall?.[0] as MatchListFilters;
}

function stubMobileMatchMedia() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe('HistoryContent', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    historyMocks.useMatchHistoryQuery.mockReturnValue(makeQueryState<MatchListResult>({ data: makeMatchListResult() }));
    historyMocks.useMatchDetailQuery.mockReturnValue(makeQueryState({ data: makeMatchDetail() }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('loads the first page and shows a loading status', () => {
    historyMocks.useMatchHistoryQuery.mockReturnValue(
      makeQueryState<MatchListResult>({ data: undefined, isLoading: true }),
    );

    renderContent();

    expect(screen.getByRole('status').textContent).toBe('Загрузка истории матчей…');
    expect(getLastFilters()).toEqual({ page: 1, limit: 20 });
  });

  it('renders match rows with formatted result, moves, accuracy, rating and date', () => {
    renderContent();

    expect(screen.getByText('Всего матчей: 1')).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Список матчей' });
    expect(within(table).getByRole('columnheader', { name: 'Дата' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: 'Соперник' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: 'Режим' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: 'Результат' })).toBeTruthy();
    expect(within(table).getByText('Онлайн')).toBeTruthy();

    expect(within(table).getByText('Адмирал_Х')).toBeTruthy();
    expect(within(table).getByText('Победа')).toBeTruthy();
    expect(within(table).getByText('34')).toBeTruthy();
    expect(within(table).getByText(/44\s*%/)).toBeTruthy();
    expect(within(table).getByText('+16')).toBeTruthy();
    expect(within(table).getByText(formatMatchDate('2026-12-17T14:32:00.000Z', 'ru'))).toBeTruthy();
  });

  it('shows the empty state without filters and the empty-filtered state with reset', async () => {
    const user = userEvent.setup({ delay: null });
    const emptyResult = makeMatchListResult({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    historyMocks.useMatchHistoryQuery.mockReturnValue(makeQueryState({ data: emptyResult }));

    renderContent();

    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Сбросить фильтры' })).toBeNull();

    const winFilter = screen.getByRole('button', { name: 'Победы' });
    expect(winFilter.getAttribute('aria-pressed')).toBe('false');
    await user.click(winFilter);

    expect(winFilter.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Все' }).getAttribute('aria-pressed')).toBe('false');
    expect(getLastFilters()).toEqual({ page: 1, limit: 20, result: 'win' });
    expect(screen.getByText('Матчей по выбранным фильтрам не найдено.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));

    expect(getLastFilters()).toEqual({ page: 1, limit: 20 });
    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
  });

  it('debounces opponent search, trims it and resets to the first page', async () => {
    const user = userEvent.setup({ delay: null });
    historyMocks.useMatchHistoryQuery.mockImplementation((filters: MatchListFilters) =>
      makeQueryState<MatchListResult>({
        data: makeMatchListResult({
          items: [makeMatchSummary({ id: `match-${filters.page}` })],
          pagination: { page: filters.page, limit: filters.limit, total: 45, totalPages: 3 },
        }),
      }),
    );

    renderContent();

    await user.click(screen.getByRole('button', { name: 'Следующая страница' }));
    expect(getLastFilters()).toEqual({ page: 2, limit: 20 });

    const search = screen.getByLabelText('Поиск по сопернику');
    await user.type(search, '  Адмирал  ');
    expect(getLastFilters()).toEqual({ page: 2, limit: 20 });

    await waitFor(
      () => {
        expect(getLastFilters()).toEqual({ page: 1, limit: 20, opponent: 'Адмирал' });
      },
      { timeout: 1500 },
    );
  });

  it('resets inner table scroll position to top when page changes', async () => {
    const user = userEvent.setup({ delay: null });
    historyMocks.useMatchHistoryQuery.mockImplementation((filters: MatchListFilters) =>
      makeQueryState<MatchListResult>({
        data: makeMatchListResult({
          items: [makeMatchSummary({ id: `match-${filters.page}` })],
          pagination: { page: filters.page, limit: 20, total: 45, totalPages: 3 },
        }),
      }),
    );

    renderContent();

    const scroller = screen.getByRole('table', { name: 'Список матчей' }).parentElement as HTMLElement;
    expect(scroller.classList.contains('ui-table__viewport')).toBe(true);
    scroller.scrollTop = 180;

    const nav = screen.getByRole('navigation', { name: 'Страницы истории матчей' });
    await user.click(within(nav).getByRole('button', { name: 'Страница 2' }));

    await waitFor(() => {
      expect(scroller.scrollTop).toBe(0);
    });
  });

  it('shows a localized error and retries the history request', async () => {
    const user = userEvent.setup({ delay: null });
    const refetch = vi.fn();
    historyMocks.useMatchHistoryQuery.mockReturnValue(
      makeQueryState<MatchListResult>({ data: undefined, error: new ApiError('offline', 0), refetch }),
    );

    renderContent();

    expect(screen.getByRole('alert').textContent).toContain('Не удалось подключиться к серверу');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('paginates through pages and resets to page one when filters change', async () => {
    const user = userEvent.setup({ delay: null });
    historyMocks.useMatchHistoryQuery.mockImplementation((filters: MatchListFilters) =>
      makeQueryState<MatchListResult>({
        data: makeMatchListResult({
          items: [makeMatchSummary({ id: `match-${filters.page}` })],
          pagination: { page: filters.page, limit: filters.limit, total: 45, totalPages: 3 },
        }),
      }),
    );

    renderContent();

    const nav = screen.getByRole('navigation', { name: 'Страницы истории матчей' });
    expect(within(nav).getByRole('button', { name: 'Предыдущая страница' })).toHaveProperty('disabled', true);

    await user.click(within(nav).getByRole('button', { name: 'Страница 2' }));
    expect(getLastFilters()).toEqual({ page: 2, limit: 20 });
    expect(within(nav).getByRole('button', { name: 'Страница 2' }).getAttribute('aria-current')).toBe('page');

    await user.click(within(nav).getByRole('button', { name: 'Следующая страница' }));
    expect(getLastFilters()).toEqual({ page: 3, limit: 20 });
    expect(within(nav).getByRole('button', { name: 'Следующая страница' })).toHaveProperty('disabled', true);

    await user.click(screen.getByRole('button', { name: 'Поражения' }));
    expect(getLastFilters()).toEqual({ page: 1, limit: 20, result: 'loss' });
  });

  it('opens match details as a modal dialog, closes via Escape and close button and restores focus', async () => {
    const user = userEvent.setup({ delay: null });

    renderContent();

    const table = screen.getByRole('table', { name: 'Список матчей' });
    const opponentCell = within(table).getByText('Адмирал_Х');
    const toggleButton = within(table).getByRole('button', { name: /Детали матча/ });
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(opponentCell);

    expect(toggleButton.getAttribute('aria-expanded')).toBe('true');
    expect(historyMocks.useMatchDetailQuery).toHaveBeenCalledWith('match-1');
    const dialog = screen.getByRole('dialog', { name: 'Детали матча' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const ariaControlsId = toggleButton.getAttribute('aria-controls');
    expect(ariaControlsId).toBeTruthy();
    expect(dialog.contains(document.getElementById(ariaControlsId as string))).toBe(true);
    expect(within(dialog).getByRole('heading', { name: 'Показатели игроков' })).toBeTruthy();
    expect(within(dialog).getByRole('heading', { name: 'Ваше поле' })).toBeTruthy();
    expect(within(dialog).getByRole('heading', { name: 'Поле соперника' })).toBeTruthy();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');

    await user.click(toggleButton);
    expect(screen.getByRole('dialog', { name: 'Детали матча' })).toBeTruthy();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggleButton);

    await user.click(toggleButton);
    expect(screen.getByRole('dialog', { name: 'Детали матча' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    await user.click(opponentCell);
    expect(screen.getByRole('heading', { name: 'Детали матча' })).toBeTruthy();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('renders mobile cards and toggles details from the card button', async () => {
    stubMobileMatchMedia();
    const user = userEvent.setup({ delay: null });

    renderContent();

    expect(screen.queryByRole('table')).toBeNull();
    const cards = screen.getByRole('list', { name: 'Список матчей' });
    const detailsButton = within(cards).getByRole('button', { name: /Детали матча/ });
    expect(detailsButton.textContent).toContain('Подробнее');
    expect(detailsButton.textContent).toContain('Адмирал_Х');

    await user.click(detailsButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Детали матча' })).toBeTruthy();
    });
    expect(detailsButton.textContent).toContain('Скрыть');
    expect(detailsButton.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows AI training rows with difficulty label and training mode, and opens AI detail with localized opponent name', async () => {
    const aiItem = makeMatchSummary({
      id: 'ai-match-1',
      mode: 'AI',
      aiDifficulty: 'medium',
      opponent: { userId: null, displayName: 'computer' },
      rating: null,
    });
    const onlineItem = makeMatchSummary({ id: 'online-1' });
    historyMocks.useMatchHistoryQuery.mockReturnValue(
      makeQueryState<MatchListResult>({
        data: makeMatchListResult({
          items: [aiItem, onlineItem],
          pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
        }),
      }),
    );
    const aiDetail = makeMatchDetail({
      id: 'ai-match-1',
      mode: 'AI',
      aiDifficulty: 'medium',
      opponent: {
        ...makeMatchDetail().opponent,
        userId: null,
        displayName: 'computer',
        rating: null,
        dataAvailability: { shots: true, shipStats: true, boards: true, rating: false },
      },
    });
    historyMocks.useMatchDetailQuery.mockReturnValue(makeQueryState({ data: aiDetail }));

    const user = userEvent.setup({ delay: null });
    renderContent();

    const table = screen.getByRole('table', { name: 'Список матчей' });
    expect(within(table).getByText('ИИ «Средне»')).toBeTruthy();
    expect(within(table).getByText('Тренировка')).toBeTruthy();
    expect(within(table).getByText('Онлайн')).toBeTruthy();

    const aiRow = within(table).getByText('ИИ «Средне»').closest('tr')!;
    await user.click(within(aiRow).getByRole('button', { name: /ИИ «Средне»/ }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Показатели игроков' })).toBeTruthy();
    });
    expect(screen.getAllByText('ИИ «Средне»').length).toBeGreaterThanOrEqual(2);
    expect(historyMocks.useMatchDetailQuery).toHaveBeenCalledWith('ai-match-1');
  });
});
