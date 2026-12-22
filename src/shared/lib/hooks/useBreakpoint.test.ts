import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useBreakpoint } from './useBreakpoint';

type MatchMediaListener = (event: MediaQueryListEvent) => void;

function setupMatchMedia(initial: Record<string, boolean>) {
  const listeners = new Map<string, Set<MatchMediaListener>>();
  const state = { ...initial };

  const matchMedia = vi.fn((query: string) => {
    const queryListeners = new Set<MatchMediaListener>();
    listeners.set(query, queryListeners);

    return {
      get matches() {
        return state[query] ?? false;
      },
      media: query,
      onchange: null,
      addEventListener: vi.fn((_event: string, listener: MatchMediaListener) => {
        queryListeners.add(listener);
      }),
      removeEventListener: vi.fn((_event: string, listener: MatchMediaListener) => {
        queryListeners.delete(listener);
      }),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList;
  });

  vi.stubGlobal('matchMedia', matchMedia);

  return {
    setMatches(nextMatches: Record<string, boolean>) {
      Object.assign(state, nextMatches);
      for (const [query, queryListeners] of listeners) {
        for (const listener of queryListeners) {
          listener({ matches: state[query] ?? false, media: query } as MediaQueryListEvent);
        }
      }
    },
  };
}

describe('useBreakpoint', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns mobile state', () => {
    setupMatchMedia({
      '(max-width: 767px)': true,
      '(min-width: 768px) and (max-width: 1199px)': false,
      '(min-width: 1200px)': false,
    });

    const { result } = renderHook(() => useBreakpoint());

    expect(result.current).toEqual({ isMobile: true, isTablet: false, isDesktop: false });
  });

  it('returns tablet state', () => {
    setupMatchMedia({
      '(max-width: 767px)': false,
      '(min-width: 768px) and (max-width: 1199px)': true,
      '(min-width: 1200px)': false,
    });

    const { result } = renderHook(() => useBreakpoint());

    expect(result.current).toEqual({ isMobile: false, isTablet: true, isDesktop: false });
  });

  it('returns desktop state', () => {
    setupMatchMedia({
      '(max-width: 767px)': false,
      '(min-width: 768px) and (max-width: 1199px)': false,
      '(min-width: 1200px)': true,
    });

    const { result } = renderHook(() => useBreakpoint());

    expect(result.current).toEqual({ isMobile: false, isTablet: false, isDesktop: true });
  });

  it('updates when media query changes', () => {
    const media = setupMatchMedia({
      '(max-width: 767px)': true,
      '(min-width: 768px) and (max-width: 1199px)': false,
      '(min-width: 1200px)': false,
    });

    const { result } = renderHook(() => useBreakpoint());
    expect(result.current.isMobile).toBe(true);

    act(() => {
      media.setMatches({
        '(max-width: 767px)': false,
        '(min-width: 768px) and (max-width: 1199px)': false,
        '(min-width: 1200px)': true,
      });
    });

    expect(result.current).toEqual({ isMobile: false, isTablet: false, isDesktop: true });
  });

  it('returns false values when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined);

    const { result } = renderHook(() => useBreakpoint());

    expect(result.current).toEqual({ isMobile: false, isTablet: false, isDesktop: false });
  });
});
