import type { FC, PropsWithChildren } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useServerHealth } from './useServerHealth';

const getHealth = vi.fn();

vi.mock('@/shared/api', () => ({
  getHealth: (...args: unknown[]) => getHealth(...args),
}));

function createWrapper(): FC<PropsWithChildren> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useServerHealth', () => {
  it('reports server available when health check succeeds', async () => {
    getHealth.mockResolvedValueOnce({ status: 'ok' });

    const { result } = renderHook(() => useServerHealth(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isChecking).toBe(false);
    });

    expect(result.current.isServerUnavailable).toBe(false);
  });

  it('reports server unavailable when health check fails', async () => {
    getHealth.mockRejectedValueOnce(new Error('Network down'));

    const { result } = renderHook(() => useServerHealth(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isServerUnavailable).toBe(true);
    });
  });
});
