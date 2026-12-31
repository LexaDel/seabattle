import { ApiError } from '@/shared/api';
import { formatDate } from '@/shared/i18n';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { beforeAll, describe, expect, it } from 'vitest';

import { boardViewToRows, getBoardSummary } from './boardView';
import { getHistoryErrorMessage } from './errors';
import { formatDuration, formatMatchDate, formatRatingDelta, getRatingTone } from './formatters';
import { getPaginationItems } from './pagination';
import { historyDetailQueryKey, historyListQueryKey } from './queryKeys';

beforeAll(() => {
  // nothing shared to prepare; keeps the suite grouped for readability
});

describe('history model helpers', () => {
  it('maps errors to localized message keys', () => {
    expect(getHistoryErrorMessage(new ApiError('offline', 0))).toBe('history.error.network');
    expect(getHistoryErrorMessage(new ApiError('offline', 503, ERROR_CODES.NETWORK_ERROR))).toBe(
      'history.error.network',
    );
    expect(getHistoryErrorMessage(new ApiError('auth', 401, ERROR_CODES.UNAUTHORIZED))).toBe(
      'history.error.unauthorized',
    );
    expect(getHistoryErrorMessage(new ApiError('verify', 403, ERROR_CODES.EMAIL_NOT_VERIFIED))).toBe(
      'history.error.verificationRequired',
    );
    expect(getHistoryErrorMessage(new ApiError('bad', 400, ERROR_CODES.VALIDATION_ERROR))).toBe(
      'history.error.validation',
    );
    expect(getHistoryErrorMessage(new ApiError('missing', 404, ERROR_CODES.NOT_FOUND))).toBe('history.error.notFound');
    expect(getHistoryErrorMessage(new ApiError('slow', 429, ERROR_CODES.RATE_LIMITED))).toBe(
      'history.error.rateLimited',
    );
    expect(getHistoryErrorMessage(new ApiError('forbidden', 403, ERROR_CODES.FORBIDDEN))).toBe(
      'history.error.forbidden',
    );
    expect(getHistoryErrorMessage(new ApiError('conflict', 409, ERROR_CODES.CONFLICT))).toBe('history.error.generic');
    expect(getHistoryErrorMessage(new Error('boom'))).toBe('history.error.generic');
  });

  it('normalizes query keys', () => {
    expect(historyListQueryKey({ page: 1, limit: 20 })).toEqual(['matches', { page: 1, limit: 20 }]);
    expect(
      historyListQueryKey({
        page: 2,
        limit: 50,
        result: 'win',
        opponent: '  Alice  ',
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-02-01T00:00:00.000Z',
      }),
    ).toEqual([
      'matches',
      {
        page: 2,
        limit: 50,
        result: 'win',
        opponent: 'Alice',
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-02-01T00:00:00.000Z',
      },
    ]);
    expect(historyListQueryKey({ page: 1, limit: 20, opponent: '   ' })).toEqual(['matches', { page: 1, limit: 20 }]);
    expect(historyDetailQueryKey('match/1')).toEqual(['matches', 'detail', 'match/1']);
  });

  it('adapts a board view to field rows and keeps board states', () => {
    const board = {
      version: 1 as const,
      fieldSize: 2,
      cells: [
        { x: 0, y: 0, state: 'empty' as const, shipId: 5 },
        { x: 0, y: 1, state: 'hit' as const, shipId: 5 },
        { x: 1, y: 0, state: 'sunk' as const, shipId: 7 },
        { x: 1, y: 1, state: 'miss' as const, shipId: null },
      ],
      ships: [],
    };

    const rows = boardViewToRows(board);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      x: 0,
      cells: [
        { x: 0, y: 0, state: 'ship', ship: 5, highlight: false },
        { x: 0, y: 1, state: 'hit', ship: 5, highlight: false },
      ],
    });
    expect(rows[1]).toEqual({
      x: 1,
      cells: [
        { x: 1, y: 0, state: 'sunk', ship: 7, highlight: false },
        { x: 1, y: 1, state: 'miss', ship: -1, highlight: false },
      ],
    });

    const sparseBoard = { ...board, cells: [{ x: 1, y: 1, state: 'miss' as const, shipId: null }] };
    const sparseRows = boardViewToRows(sparseBoard);
    expect(sparseRows[0]?.cells[0]).toEqual({ x: 0, y: 0, state: 'empty', ship: -1, highlight: false });
    expect(sparseRows[1]?.cells[1]).toEqual({ x: 1, y: 1, state: 'miss', ship: -1, highlight: false });
  });

  it('summarizes hits, misses and sunk cells', () => {
    const board = {
      version: 1 as const,
      fieldSize: 2,
      cells: [
        { x: 0, y: 0, state: 'hit' as const, shipId: 1 },
        { x: 0, y: 1, state: 'miss' as const, shipId: null },
        { x: 1, y: 0, state: 'sunk' as const, shipId: 2 },
        { x: 1, y: 1, state: 'miss' as const, shipId: 3, auto: true },
      ],
      ships: [],
    };

    expect(getBoardSummary(board)).toEqual({ hits: 1, misses: 1, sunk: 1 });
  });

  it('builds pagination items with stable ellipsis keys', () => {
    expect(getPaginationItems(1, 0)).toEqual([]);
    expect(getPaginationItems(1, 1)).toEqual([{ type: 'page', page: 1 }]);
    expect(getPaginationItems(1, 13)).toEqual([
      { type: 'page', page: 1 },
      { type: 'page', page: 2 },
      { type: 'ellipsis', key: 'gap-2-13' },
      { type: 'page', page: 13 },
    ]);
    expect(getPaginationItems(7, 13)).toEqual([
      { type: 'page', page: 1 },
      { type: 'ellipsis', key: 'gap-1-6' },
      { type: 'page', page: 6 },
      { type: 'page', page: 7 },
      { type: 'page', page: 8 },
      { type: 'ellipsis', key: 'gap-8-13' },
      { type: 'page', page: 13 },
    ]);
  });

  it('formats rating deltas, tones, durations and match dates', () => {
    expect(formatRatingDelta(16)).toBe('+16');
    expect(formatRatingDelta(-15)).toBe('−15');
    expect(formatRatingDelta(0)).toBe('0');
    expect(getRatingTone({ before: 1, after: 2, delta: 1 })).toBe('positive');
    expect(getRatingTone({ before: 2, after: 1, delta: -1 })).toBe('negative');
    expect(getRatingTone({ before: 2, after: 2, delta: 0 })).toBe('neutral');
    expect(getRatingTone(null)).toBe('neutral');
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(252)).toBe('4:12');
    expect(formatDuration(3661)).toBe('1:01:01');
    expect(formatDuration(-5)).toBe('0:00');

    const value = '2026-12-17T14:32:00.000Z';
    const expected = formatDate(value, 'ru', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    expect(formatMatchDate(value, 'ru')).toBe(expected);
  });
});
