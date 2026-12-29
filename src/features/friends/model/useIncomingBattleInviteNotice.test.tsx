import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useIncomingBattleInviteNotice } from './useIncomingBattleInviteNotice';

describe('useIncomingBattleInviteNotice', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows localized notice, hides when disabled, and restarts timer on repeated same message', () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useIncomingBattleInviteNotice(enabled),
      { initialProps: { enabled: true } },
    );

    expect(result.current.noticeMessageKey).toBeNull();

    act(() => {
      result.current.showNotice('friends.invite.incoming.outcome.cancelled', { name: 'Алиса' });
    });
    expect(result.current.noticeMessageKey).toBe('friends.invite.incoming.outcome.cancelled');
    expect(result.current.noticeValues).toEqual({ name: 'Алиса' });

    act(() => {
      result.current.showNotice('friends.invite.error.expired');
    });
    expect(result.current.noticeMessageKey).toBe('friends.invite.error.expired');
    expect(result.current.noticeValues).toBeNull();

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    rerender({ enabled: false });
    expect(result.current.noticeMessageKey).toBeNull();
    rerender({ enabled: true });
    expect(result.current.noticeMessageKey).toBe('friends.invite.error.expired');

    // Repeat same message key after 2 more seconds -> timer restarts for full 6s
    act(() => {
      vi.advanceTimersByTime(2000);
      result.current.showNotice('friends.invite.error.expired');
    });
    act(() => {
      vi.advanceTimersByTime(5500);
    });
    expect(result.current.noticeMessageKey).toBe('friends.invite.error.expired');

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(result.current.noticeMessageKey).toBeNull();
  });
});
