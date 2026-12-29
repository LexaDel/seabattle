import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useIncomingInviteExpiryClock } from './useIncomingInviteExpiryClock';

describe('useIncomingInviteExpiryClock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ticks every second only while nextExpiryMs is non-null and cleans up on unmount', () => {
    vi.setSystemTime(10_000);
    const { result, rerender, unmount } = renderHook(
      ({ nextExpiryMs }: { nextExpiryMs: number | null }) => useIncomingInviteExpiryClock(nextExpiryMs),
      { initialProps: { nextExpiryMs: null as number | null } },
    );

    expect(result.current).toBe(10_000);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current).toBe(10_000);

    rerender({ nextExpiryMs: 20_000 });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(15_000);

    rerender({ nextExpiryMs: null });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(15_000);

    rerender({ nextExpiryMs: 30_000 });
    unmount();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(vi.getTimerCount()).toBe(0);
  });
});
