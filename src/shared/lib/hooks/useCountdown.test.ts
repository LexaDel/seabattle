import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCountdown } from './useCountdown';

const BASE_TIME = Date.parse('2026-01-01T12:00:00.000Z');

function isoAfterMilliseconds(milliseconds: number): string {
  return new Date(BASE_TIME + milliseconds).toISOString();
}

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE_TIME);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calculates remaining seconds from the server ISO deadline with ceil', () => {
    const { result } = renderHook(() => useCountdown(isoAfterMilliseconds(1_500)));

    expect(result.current).toBe(2);
  });

  it('updates on interval, clamps at zero and clears the interval after expiry', () => {
    const { result } = renderHook(() => useCountdown(isoAfterMilliseconds(2_500)));

    expect(result.current).toBe(3);
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(2);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the interval on unmount', () => {
    const { unmount } = renderHook(() => useCountdown(isoAfterMilliseconds(10_000)));

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('recreates the countdown when the deadline changes', () => {
    const { result, rerender } = renderHook(({ deadline }: { deadline: string | null }) => useCountdown(deadline), {
      initialProps: { deadline: isoAfterMilliseconds(10_000) as string | null },
    });

    expect(result.current).toBe(10);

    rerender({ deadline: isoAfterMilliseconds(4_000) });

    expect(result.current).toBe(4);
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(3);

    rerender({ deadline: null });

    expect(result.current).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('returns zero without starting a timer for missing or invalid deadlines', () => {
    const missing = renderHook(() => useCountdown(null));
    expect(missing.result.current).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    const invalid = renderHook(() => useCountdown('not-a-date'));
    expect(invalid.result.current).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
