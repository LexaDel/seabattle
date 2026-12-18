import type { Preview } from '@storybook/react-webpack5';

import { createElement } from 'react';

import { applyTheme, type Theme } from '../src/app/lib/theme';

import '../src/app/styles/global.scss';

const preview: Preview = {
  decorators: [
    (Story, context) => {
      const theme: Theme = context.globals.theme === 'light' ? 'light' : 'dark';

      applyTheme(theme);

      return createElement(Story);
    },
  ],
  globalTypes: {
    theme: {
      description: 'Тема интерфейса',
      toolbar: {
        title: 'Тема',
        icon: 'paintbrush',
        items: [
          { value: 'dark', title: 'Тёмная', icon: 'moon' },
          { value: 'light', title: 'Светлая', icon: 'sun' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'dark',
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
  },
};

export default preview;
