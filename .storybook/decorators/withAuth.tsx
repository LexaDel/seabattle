import type { Decorator } from '@storybook/react';
import type { ReactNode } from 'react';

import { useMemo } from 'react';

import type { AuthFixtureParameters } from '../../src/test/fixtures';

import { AuthContext } from '../../src/features/auth/model/AuthContext';
import { createAuthFixture } from '../../src/test/fixtures';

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
