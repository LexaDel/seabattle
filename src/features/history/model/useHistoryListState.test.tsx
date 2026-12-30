import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MatchListFilters } from './types';

import { useHistoryListState } from './useHistoryListState';

describe('useHistoryListState', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces and trims opponent search, committing query and page reset atomically', () => {
    vi.useFakeTimers();
    const filtersSeen: MatchListFilters[] = [];
    const { result } = renderHook(() => {
      const state = useHistoryListState();
      filtersSeen.push(state.filters);
      return state;
    });

    act(() => {
      result.current.goToPage(3);
    });
    act(() => {
      result.current.toggleMatch('match-1');
    });
    act(() => {
      result.current.changeSearchInput('  Адмирал  ');
    });

    expect(result.current.searchInput).toBe('  Адмирал  ');
    expect(result.current.filters).toEqual({ page: 3, limit: 20 });
    expect(result.current.selectedMatchId).toBe('match-1');

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current.filters).toEqual({ page: 1, limit: 20, opponent: 'Адмирал' });
    expect(result.current.selectedMatchId).toBeNull();
    expect(result.current.isFiltered).toBe(true);
    expect(filtersSeen.some((item) => item.opponent !== undefined && item.page !== 1)).toBe(false);
  });

  it('does not reset page or selection when trimmed opponent did not change', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useHistoryListState());

    act(() => {
      result.current.changeSearchInput('Адмирал');
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    act(() => {
      result.current.goToPage(2);
    });
    act(() => {
      result.current.toggleMatch('match-7');
    });

    act(() => {
      result.current.changeSearchInput('  Адмирал ');
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current.filters).toEqual({ page: 2, limit: 20, opponent: 'Адмирал' });
    expect(result.current.selectedMatchId).toBe('match-7');
  });

  it('resets page and detail on result filter change and ignores repeated filter selection', () => {
    const { result } = renderHook(() => useHistoryListState());

    act(() => {
      result.current.goToPage(2);
    });
    act(() => {
      result.current.toggleMatch('match-1');
    });
    act(() => {
      result.current.setResultFilter('loss');
    });

    expect(result.current.filters).toEqual({ page: 1, limit: 20, result: 'loss' });
    expect(result.current.selectedMatchId).toBeNull();

    act(() => {
      result.current.goToPage(2);
    });
    act(() => {
      result.current.setResultFilter('loss');
    });

    expect(result.current.filters).toEqual({ page: 2, limit: 20, result: 'loss' });
  });

  it('handles page bounds, match toggle and detail close transitions', () => {
    const { result } = renderHook(() => useHistoryListState());

    act(() => {
      result.current.goToPage(0);
    });
    act(() => {
      result.current.goToPage(Number.NaN);
    });
    expect(result.current.page).toBe(1);

    act(() => {
      result.current.goToPage(2);
    });
    expect(result.current.page).toBe(2);

    act(() => {
      result.current.toggleMatch('match-1');
    });
    expect(result.current.selectedMatchId).toBe('match-1');

    act(() => {
      result.current.toggleMatch('match-2');
    });
    expect(result.current.selectedMatchId).toBe('match-2');

    act(() => {
      result.current.goToPage(2);
    });
    expect(result.current.selectedMatchId).toBe('match-2');

    act(() => {
      result.current.goToPage(3);
    });
    expect(result.current.selectedMatchId).toBeNull();

    act(() => {
      result.current.toggleMatch('match-3');
    });
    act(() => {
      result.current.closeDetail();
    });
    expect(result.current.selectedMatchId).toBeNull();
  });

  it('cancels a pending debounced search on resetFilters and on unmount', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const { result, unmount } = renderHook(() => useHistoryListState());

    act(() => {
      result.current.goToPage(3);
      result.current.setResultFilter('win');
      result.current.changeSearchInput('Волк');
    });

    act(() => {
      result.current.resetFilters();
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current.filters).toEqual({ page: 1, limit: 20 });
    expect(result.current.searchInput).toBe('');
    expect(result.current.resultFilter).toBe('all');
    expect(result.current.isFiltered).toBe(false);

    act(() => {
      result.current.changeSearchInput('Немо');
    });
    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });
});
