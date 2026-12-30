import type { State } from '@/widgets/battleship';

import { useAuthStore } from '@/features/auth/model/authStore';
import { reportAiMatch } from '@/features/history';
import { ApiError } from '@/shared/api';
import { seedAuthTokens } from '@/test/authTestUtils';
import { createInitialState } from '@/widgets/battleship';
import { GAME_MODE, GAME_OVER } from '@seabattle/game-core';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useReportLocalAiMatch } from './useReportLocalAiMatch';

vi.mock('@/features/history', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/history')>();
  return {
    ...actual,
    reportAiMatch: vi.fn(),
  };
});

function makeFinishedState(winner = 'Alice'): State {
  return {
    ...createInitialState(['Alice']),
    gameState: GAME_OVER,
    winner,
  };
}

describe('useReportLocalAiMatch', () => {
  afterEach(() => {
    vi.mocked(reportAiMatch).mockReset();
    useAuthStore.getState().clearTokens();
  });

  it('does not report when unauthenticated, game is not over or game mode is hot-seat', () => {
    const finished = makeFinishedState();

    const guestView = renderHook(() =>
      useReportLocalAiMatch({
        state: finished,
        players: ['Alice'],
        gameMode: GAME_MODE.USER_VS_PC,
        difficulty: 'medium',
      }),
    );

    expect(reportAiMatch).not.toHaveBeenCalled();
    guestView.unmount();

    seedAuthTokens();
    renderHook(() =>
      useReportLocalAiMatch({
        state: { ...finished, gameState: 'Alice' },
        players: ['Alice'],
        gameMode: GAME_MODE.USER_VS_PC,
        difficulty: 'medium',
      }),
    );
    renderHook(() =>
      useReportLocalAiMatch({ state: finished, players: ['Alice', 'Bob'], gameMode: GAME_MODE.USER_VS_USER }),
    );

    expect(reportAiMatch).not.toHaveBeenCalled();
  });

  it('reports a finished AI game once with UUID, difficulty, dates and result from human perspective', async () => {
    seedAuthTokens();
    vi.mocked(reportAiMatch).mockResolvedValue({ id: 'server-ai-1' });
    const state = makeFinishedState('Alice');

    const { rerender } = renderHook(
      (props: { currentState?: State }) =>
        useReportLocalAiMatch({
          state: props.currentState,
          players: ['Alice'],
          gameMode: GAME_MODE.USER_VS_PC,
          difficulty: 'hard',
        }),
      { initialProps: { currentState: undefined as State | undefined } },
    );

    expect(reportAiMatch).not.toHaveBeenCalled();
    rerender({ currentState: state });
    rerender({ currentState: { ...state } });

    await waitFor(() => {
      expect(reportAiMatch).toHaveBeenCalledTimes(1);
    });

    const [token, payload] = vi.mocked(reportAiMatch).mock.calls[0]!;
    expect(token).toBeTruthy();
    expect(payload.clientMatchId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(payload.aiDifficulty).toBe('hard');
    expect(payload.result).toBe('win');
    expect(Date.parse(payload.finishedAt)).toBeGreaterThanOrEqual(Date.parse(payload.startedAt));
    expect(payload.you.shots).toBe(payload.you.hits + payload.you.misses);
    expect(payload.you.board.cells).toHaveLength(100);
    expect(payload.ai.board.cells).toHaveLength(100);
  });

  it('records loss for the human when AI wins and retries once on network failure', async () => {
    seedAuthTokens();
    vi.mocked(reportAiMatch)
      .mockRejectedValueOnce(new ApiError('offline', 0))
      .mockResolvedValue({ id: 'server-ai-loss' });

    renderHook(() =>
      useReportLocalAiMatch({
        state: makeFinishedState('computer'),
        players: ['Alice'],
        gameMode: GAME_MODE.USER_VS_PC,
        difficulty: 'easy',
      }),
    );

    await waitFor(() => {
      expect(reportAiMatch).toHaveBeenCalledTimes(2);
    });
    expect(vi.mocked(reportAiMatch).mock.calls[0]?.[1].result).toBe('loss');
    expect(vi.mocked(reportAiMatch).mock.calls[1]?.[1].clientMatchId).toBe(
      vi.mocked(reportAiMatch).mock.calls[0]?.[1].clientMatchId,
    );
  });

  it('swallows non-network API errors without unhandled rejections', async () => {
    seedAuthTokens();
    vi.mocked(reportAiMatch).mockRejectedValue(new ApiError('forbidden', 403));

    const { unmount } = renderHook(() =>
      useReportLocalAiMatch({
        state: makeFinishedState('Alice'),
        players: ['Alice'],
        gameMode: GAME_MODE.USER_VS_PC,
        difficulty: 'medium',
      }),
    );

    await waitFor(() => {
      expect(reportAiMatch).toHaveBeenCalledTimes(1);
    });
    unmount();
    await act(async () => {
      await Promise.resolve();
    });
  });
});
