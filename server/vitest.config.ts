import 'dotenv/config';
import { defineConfig } from 'vitest/config';

process.env.DATABASE_URL ??= 'postgresql://seabattle:seabattle@localhost:5432/seabattle';
process.env.JWT_ACCESS_SECRET ??= 'test-secret-at-least-32-characters-long';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json', 'json-summary'],
      reportsDirectory: 'coverage',
      reportOnFailure: true,
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', 'src/**/index.ts', 'src/generated/**', 'prisma.config.ts'],
    },
  },
});
