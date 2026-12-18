import type { AuthFixtureParameters } from '@/test/fixtures';
import type { Decorator } from '@storybook/react';
import type { ReactNode } from 'react';

import { createAuthFixture } from '@/test/fixtures';
import { useMemo } from 'react';

import { AuthContext } from '../../src/features/auth/model/AuthContext';

export type StorybookAuthParameters = AuthFixtureParameters;

interface StorybookAuthProviderProps {
  children: ReactNode;
  parameters: StorybookAuthParameters;
}

function StorybookAuthProvider({ children, parameters }: StorybookAuthProviderProps) {
  const value = useMemo(() => createAuthFixture(parameters), [parameters]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const withAuth: Decorator = (Story, context) => {
  const parameters = (context.parameters.auth ?? {}) as StorybookAuthParameters;

  return (
    <StorybookAuthProvider parameters={parameters}>
      <Story />
    </StorybookAuthProvider>
  );
};
