import type { StorybookConfig } from '@storybook/react-webpack5';
import type { Configuration as WebpackConfig } from 'webpack';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const projectWebpackConfig = require('../webpack.config.js') as WebpackConfig;

const PROJECT_SASS_LOAD_PATHS = ['src'];

interface LoaderUseItem {
  loader?: string;
  options?: Record<string, unknown>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function addLoadPathsToSassLoader(rule: Record<string, unknown>): void {
  if (!rule.use) {
    return;
  }

  const useItems: unknown[] = Array.isArray(rule.use) ? [...rule.use] : [rule.use];

  useItems.forEach((item, index) => {
    if (typeof item === 'function') {
      return;
    }

    if (typeof item === 'string') {
      if (item.includes('sass-loader')) {
        useItems[index] = {
          loader: item,
          options: {
            sassOptions: {
              loadPaths: PROJECT_SASS_LOAD_PATHS,
            },
          },
        };
      }

      return;
    }

    if (!isObject(item)) {
      return;
    }

    const loader = item.loader;

    if (typeof loader === 'string' && loader.includes('sass-loader')) {
      const options = (item.options ?? {}) as Record<string, unknown>;
      const sassOptions = (options.sassOptions ?? {}) as Record<string, unknown>;
      const existingLoadPaths = Array.isArray(sassOptions.loadPaths)
        ? (sassOptions.loadPaths as string[])
        : [];

      item.options = {
        ...options,
        sassOptions: {
          ...sassOptions,
          loadPaths: [...existingLoadPaths, ...PROJECT_SASS_LOAD_PATHS],
        },
      };
    }
  });

  rule.use = useItems as LoaderUseItem[];
}

function patchSassLoaderRules(rules: unknown[]): void {
  rules.forEach((rule) => {
    if (!isObject(rule)) {
      return;
    }

    if (rule.use) {
      addLoadPathsToSassLoader(rule);
    }

    if (Array.isArray(rule.oneOf)) {
      patchSassLoaderRules(rule.oneOf);
    }
  });
}

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts', '../src/**/*.stories.tsx'],
  addons: [
    '@storybook/addon-essentials',
    '@storybook/addon-interactions',
    '@storybook/addon-a11y',
  ],
  framework: {
    name: '@storybook/react-webpack5',
    options: {},
  },
  webpackFinal: async (config) => {
    if (!config.resolve) {
      config.resolve = {};
    }

    config.resolve.alias = {
      ...config.resolve.alias,
      ...projectWebpackConfig.resolve?.alias,
    };

    config.resolve.extensions = [
      ...(config.resolve.extensions ?? []),
      ...(projectWebpackConfig.resolve?.extensions ?? []),
    ];

    if (config.module?.rules) {
      patchSassLoaderRules(config.module.rules);
    }

    return config;
  },
};

export default config;
