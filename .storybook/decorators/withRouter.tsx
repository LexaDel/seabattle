import type { Decorator } from '@storybook/react';
import type { InitialEntry } from 'react-router';

import { MemoryRouter } from 'react-router';

export interface StorybookRouterParameters {
  basename?: string;
  initialEntries?: InitialEntry[];
  initialIndex?: number;
}

export const withRouter: Decorator = (Story, context) => {
  const {
    basename,
    initialEntries = ['/'],
    initialIndex,
  } = (context.parameters.router ?? {}) as StorybookRouterParameters;
  const routerKey = `${context.id}:${basename ?? ''}:${initialEntries.join('|')}:${initialIndex ?? ''}`;

  return (
    <MemoryRouter key={routerKey} basename={basename} initialEntries={initialEntries} initialIndex={initialIndex}>
      <Story />
    </MemoryRouter>
  );
};
