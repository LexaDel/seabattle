import type { Decorator } from '@storybook/react';

import { applyTheme, type Theme } from '../../src/app/lib/theme';

export const withTheme: Decorator = (Story, context) => {
  const theme: Theme = context.globals.theme === 'light' ? 'light' : 'dark';

  applyTheme(theme);

  return <Story />;
};
