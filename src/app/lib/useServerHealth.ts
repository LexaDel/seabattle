import { getHealth } from '@/shared/api';
import { useQuery } from '@tanstack/react-query';

export const HEALTH_QUERY_KEY = ['health'] as const;

export function useServerHealth() {
  const query = useQuery({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: getHealth,
    retry: false,
    staleTime: 30_000,
  });

  return {
    isServerUnavailable: query.isError,
    isChecking: query.isPending,
  };
}
