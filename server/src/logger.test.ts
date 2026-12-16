import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('logger', () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it('logs messages at the requested level', async () => {
    const { logger } = await import('./logger.js');

    logger.info('hello');

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy.mock.calls[0]?.[0]).toContain('[INFO]');
    expect(logSpy.mock.calls[0]?.[0]).toContain('hello');
  });

  it('includes metadata when provided', async () => {
    const { logger } = await import('./logger.js');

    logger.warn('warning', { code: 42 });

    const output = String(logSpy.mock.calls[0]?.[0]);
    expect(output).toContain('warning');
    expect(output).toContain('"code":42');
  });

  it('filters out messages below the configured log level', async () => {
    vi.stubEnv('LOG_LEVEL', 'error');
    const { logger } = await import('./logger.js');

    logger.debug('debug message');
    logger.info('info message');
    logger.warn('warn message');
    logger.error('error message');

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy.mock.calls[0]?.[0]).toContain('error message');
  });
});
