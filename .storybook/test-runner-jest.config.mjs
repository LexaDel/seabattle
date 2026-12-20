import { getJestConfig } from '@storybook/test-runner';

const defaultConfig = getJestConfig();
const testRoot = process.env.TEST_ROOT ?? process.cwd();

/** @type {import('@jest/types').Config.InitialOptions} */
export default {
  ...defaultConfig,
  rootDir: testRoot,
  roots: [testRoot],
};
