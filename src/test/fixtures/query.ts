import type { QueryKey } from '@tanstack/react-query';

export interface QueryFixture {
  queryKey: QueryKey;
  data: unknown;
}

export const EMPTY_QUERY_FIXTURES: readonly QueryFixture[] = [];
