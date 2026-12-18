import type { Decorator } from '@storybook/react';
import type { QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { createQueryClient } from '../../src/app/lib/queryClient';

export interface StorybookQueryFixture {
  queryKey: QueryKey;
  data: unknown;
}

export interface StorybookQueryClientParameters {
  queries?: StorybookQueryFixture[];
}

interface StorybookQueryClientProviderProps {
  children: ReactNode;
  queries: StorybookQueryFixture[];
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
  const { queries = [] } = (context.parameters.queryClient ?? {}) as StorybookQueryClientParameters;

  return (
    <StorybookQueryClientProvider key={context.id} queries={queries}>
      <Story />
    </StorybookQueryClientProvider>
  );
};
