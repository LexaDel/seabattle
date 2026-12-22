import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@seabattle/game-core': path.resolve(__dirname, 'packages/game-core/src'),
      '@seabattle/game-protocol': path.resolve(__dirname, 'packages/game-protocol/src'),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        loadPaths: [path.resolve('src')],
      },
    },
  },
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'packages/**/*.test.ts'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json', 'json-summary'],
      reportsDirectory: 'coverage',
      reportOnFailure: true,
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
      include: ['src/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.stories.{ts,tsx}',
        'src/**/*.d.ts',
        'src/test/**',
        'src/**/index.ts',
        'src/app/index.tsx',
        'src/app/lib/registerServiceWorker.ts',
        'src/pages/ui-showcase/**',
        'src/app/router/ui/UiShowcaseRoute/**',
        'packages/**/*.test.ts',
        'packages/**/*.d.ts',
        'packages/**/index.ts',
      ],
    },
  },
});
