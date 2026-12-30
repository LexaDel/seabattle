import type { Preview } from '@storybook/react-webpack5';

import { withAuth, withI18n, withQueryClient, withRouter, withTheme } from './decorators';

import '../src/app/styles/global.scss';

const preview: Preview = {
  decorators: [withTheme, withI18n, withRouter, withAuth, withQueryClient],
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
    locale: {
      description: 'Язык интерфейса',
      toolbar: {
        title: 'Локаль',
        icon: 'globe',
        items: [
          { value: 'ru', title: 'Русский' },
          { value: 'en', title: 'English' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'dark',
    locale: 'ru',
  },
  parameters: {
    // a11y is checked in postVisit of .storybook/test-runner.ts via axe-playwright;
    // disabling addon-a11y's duplicate afterEach axe.run avoids concurrent axe runs.
    a11y: { test: 'off' },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    viewport: {
      options: {
        desktop1440: {
          name: 'Desktop 1440',
          styles: { width: '1440px', height: '900px' },
          type: 'desktop',
        },
        desktop1280: {
          name: 'Desktop 1280',
          styles: { width: '1280px', height: '800px' },
          type: 'desktop',
        },
        tabletLandscape: {
          name: 'Tablet landscape',
          styles: { width: '1024px', height: '768px' },
          type: 'tablet',
        },
        tabletPortrait: {
          name: 'Tablet portrait',
          styles: { width: '768px', height: '1024px' },
          type: 'tablet',
        },
        mobile360: {
          name: 'Mobile 360',
          styles: { width: '360px', height: '800px' },
          type: 'mobile',
        },
        mobile320: {
          name: 'Mobile 320',
          styles: { width: '320px', height: '568px' },
          type: 'mobile',
        },
      },
    },
  },
};

export default preview;
