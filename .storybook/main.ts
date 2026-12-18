import type { StorybookConfig } from '@storybook/react-webpack5';
import type { Configuration as WebpackConfig } from 'webpack';

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const projectWebpackConfig = require('../webpack.config.js') as WebpackConfig;
const STYLE_LOADER = require.resolve('style-loader', {
  paths: [require.resolve('@storybook/builder-webpack5')],
});

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function replaceCssExtractLoaderWithStyleLoader(loader: unknown): unknown {
  if (typeof loader === 'string' && loader.includes('mini-css-extract-plugin')) {
    return STYLE_LOADER;
  }

  if (isObject(loader) && typeof loader.loader === 'string' && loader.loader.includes('mini-css-extract-plugin')) {
    return { ...loader, loader: STYLE_LOADER };
  }

  return loader;
}

function adaptProjectRuleForStorybook(rule: unknown): unknown {
  if (!isObject(rule) || !rule.use) {
    return rule;
  }

  const use = Array.isArray(rule.use) ? rule.use : [rule.use];

  return {
    ...rule,
    use: use.map(replaceCssExtractLoaderWithStyleLoader),
  };
}

const projectModuleRules = (projectWebpackConfig.module?.rules ?? []).filter(Boolean).map(adaptProjectRuleForStorybook);

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts', '../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-a11y'],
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

    config.module = config.module ?? {};
    config.module.rules = [...(config.module.rules ?? []), ...projectModuleRules] as NonNullable<
      typeof config.module.rules
    >;

    return config;
  },
};

export default config;
