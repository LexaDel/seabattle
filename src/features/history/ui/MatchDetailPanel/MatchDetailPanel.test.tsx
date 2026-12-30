import { ApiError } from '@/shared/api';
import { formatNumber } from '@/shared/i18n';
import { I18nTestProvider } from '@/test/authTestUtils';
import { makeBoardView, makeMatchDetail, makeParticipantBlock } from '@/test/fixtures';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MatchDetailPanel } from './MatchDetailPanel';

const historyMocks = vi.hoisted(() => ({
  useMatchDetailQuery: vi.fn(),
}));

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    useMatchDetailQuery: historyMocks.useMatchDetailQuery,
  };
});

function renderPanel(overrides: Partial<Parameters<typeof MatchDetailPanel>[0]> = {}) {
  const onClose = vi.fn();

  render(
    <I18nTestProvider>
      <MatchDetailPanel matchId="match-1" panelId="detail-panel" onClose={onClose} {...overrides} />
    </I18nTestProvider>,
  );

  return { onClose };
}

describe('MatchDetailPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    historyMocks.useMatchDetailQuery.mockReturnValue({
      data: makeMatchDetail(),
      error: null,
      isLoading: false,
      refetch: vi.fn(),
    });
  });

  it('shows a loading status', () => {
    historyMocks.useMatchDetailQuery.mockReturnValue({
      data: undefined,
      error: null,
      isLoading: true,
      refetch: vi.fn(),
    });

    renderPanel();

    expect(screen.getByRole('status').textContent).toBe('Загрузка деталей матча…');
  });

  it('shows a not-found error and retries on demand', async () => {
    const user = userEvent.setup({ delay: null });
    const refetch = vi.fn();
    historyMocks.useMatchDetailQuery.mockReturnValue({
      data: undefined,
      error: new ApiError('missing', 404, ERROR_CODES.NOT_FOUND),
      isLoading: false,
      refetch,
    });

    renderPanel();

    expect(screen.getByRole('alert').textContent).toContain('Матч не найден или недоступен.');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('renders match summary, participant statistics, ship stats and boards', async () => {
    const user = userEvent.setup({ delay: null });
    const ownBoard = makeBoardView({
      cells: [
        { x: 0, y: 0, state: 'hit', shipId: 1 },
        { x: 0, y: 1, state: 'miss', shipId: null },
        { x: 1, y: 0, state: 'sunk', shipId: 2 },
        { x: 1, y: 1, state: 'empty', shipId: 3 },
      ],
    });
    const opponentBoard = makeBoardView({
      cells: [{ x: 0, y: 0, state: 'miss', shipId: null }],
    });
    historyMocks.useMatchDetailQuery.mockReturnValue({
      data: makeMatchDetail({ boards: { own: ownBoard, opponent: opponentBoard } }),
      error: null,
      isLoading: false,
      refetch: vi.fn(),
    });

    const { onClose } = renderPanel();

    expect(screen.getByRole('heading', { name: 'Детали матча' })).toBeTruthy();
    expect(screen.getAllByText('Адмирал_Х')).toHaveLength(2);
    expect(screen.getByText('Победа')).toBeTruthy();
    expect(screen.getByText('12:00')).toBeTruthy();
    expect(screen.getAllByText(formatNumber(34, 'ru')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/44\s*%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Вы')).toBeTruthy();
    expect(screen.getByText('1500 → 1516')).toBeTruthy();
    expect(screen.getByText('1520 → 1500')).toBeTruthy();
    expect(screen.getByText('−20')).toBeTruthy();
    expect(screen.getByText('Размер 1: 4')).toBeTruthy();
    expect(screen.getByText('Размер 4: 0')).toBeTruthy();
    expect(screen.getByText('Попадания: 1 · Промахи: 1 · Потопленные клетки: 1')).toBeTruthy();
    expect(screen.getByText('Попадания: 0 · Промахи: 1 · Потопленные клетки: 0')).toBeTruthy();

    const boards = document.querySelectorAll('.history__board .seabattle-field');
    expect(boards).toHaveLength(2);
    const ownBoardElement = boards[0] as HTMLElement;
    expect(ownBoardElement.querySelector('[data-cell-x="1"][data-cell-y="1"]')?.classList.contains('ship')).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes by Escape and backdrop and exposes dialog semantics', async () => {
    const user = userEvent.setup({ delay: null });
    const { onClose } = renderPanel();

    const dialog = screen.getByRole('dialog', { name: 'Детали матча' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const heading = screen.getByRole('heading', { name: 'Детали матча' });
    expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    const backdrop = document.querySelector('.history-detail-modal__backdrop') as HTMLElement;
    await user.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('handles legacy and forfeited matches with unavailable data placeholders', () => {
    const unavailable = { shots: false, shipStats: false, boards: false, rating: false };
    const legacyBlock = makeParticipantBlock({
      shots: null,
      hits: null,
      misses: null,
      accuracy: null,
      rating: null,
      shipStats: null,
      dataAvailability: unavailable,
    });
    const opponentBlock = makeParticipantBlock({
      ...legacyBlock,
      userId: 'opponent-1',
      displayName: 'Гость',
      result: 'loss',
    });
    historyMocks.useMatchDetailQuery.mockReturnValue({
      data: makeMatchDetail({
        status: 'FORFEITED',
        shots: 0,
        hits: 0,
        misses: 0,
        accuracy: null,
        rating: null,
        durationSec: null,
        dataAvailability: unavailable,
        you: legacyBlock,
        opponent: opponentBlock,
        boards: { own: null, opponent: null },
      }),
      error: null,
      isLoading: false,
      refetch: vi.fn(),
    });

    renderPanel();

    expect(screen.getByText('Сдача')).toBeTruthy();
    expect(screen.getAllByText('Статистика ходов недоступна')).toHaveLength(2);
    expect(screen.getAllByText('Рейтинг недоступен')).toHaveLength(2);
    expect(screen.getAllByText('Данных о кораблях нет')).toHaveLength(2);
    expect(screen.getAllByText('Снимок поля недоступен')).toHaveLength(2);

    const detail = screen.getByRole('dialog', { name: 'Детали матча' });
    expect(detail.getAttribute('aria-modal')).toBe('true');
    expect(within(detail).getAllByText('—').length).toBeGreaterThanOrEqual(2);
    expect(within(detail).getByText('0')).toBeTruthy();
  });
});
