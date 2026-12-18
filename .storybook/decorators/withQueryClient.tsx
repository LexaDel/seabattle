import type { QueryFixture } from '@/test/fixtures';
import type { Decorator } from '@storybook/react';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/app/lib';
import { EMPTY_QUERY_FIXTURES } from '@/test/fixtures';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

export type StorybookQueryFixture = QueryFixture;

export interface StorybookQueryClientParameters {
  queries?: StorybookQueryFixture[];
}

interface StorybookQueryClientProviderProps {
  children: ReactNode;
  queries: readonly StorybookQueryFixture[];
}

function StorybookQueryClientProvider({ children, queries }: StorybookQueryClientProviderProps) {
  const [queryClient] = useState(() => {
    const client = createQueryClient();

    for (const query of queries) {
      client.setQueryData(query.queryKey, query.data);
    }

    return client;
  });

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

export const withQueryClient: Decorator = (Story, context) => {
  const { queries = EMPTY_QUERY_FIXTURES } = (context.parameters.queryClient ?? {}) as StorybookQueryClientParameters;

  return (
    <StorybookQueryClientProvider key={context.id} queries={queries}>
      <Story />
    </StorybookQueryClientProvider>
  );
};
