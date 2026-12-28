import type { Request, Response, NextFunction } from 'express';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../logger.js', () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { ERROR_CODES } from '@seabattle/game-protocol';

import { env } from '../../config/env.js';
import { logger } from '../../logger.js';
import { ApiError } from '../../utils/ApiError.js';
import { errorHandler } from './errorHandler.js';

const createResponse = (overrides: Partial<Response> = {}): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
    headersSent: false,
    ...overrides,
  }) as unknown as Response;

describe('errorHandler', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('returns the status and message for an ApiError', () => {
    const req = { path: '/register', method: 'POST' } as Request;
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    errorHandler(new ApiError('Conflict', 409), req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        status: 409,
        code: ERROR_CODES.CONFLICT,
        message: 'Conflict',
      }),
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('logs and returns 500 for unknown errors', () => {
    const req = { path: '/register', method: 'POST' } as Request;
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    errorHandler(new Error('Database exploded'), req, res, next);

    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        status: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Database exploded',
      }),
    );
  });

  it('uses default message when the error has no message', () => {
    const req = { path: '/register', method: 'POST' } as Request;
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    errorHandler(new Error(''), req, res, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Internal Server Error',
      }),
    );
  });

  it('forwards the error when headers have already been sent', () => {
    const req = { path: '/register', method: 'POST' } as Request;
    const res = createResponse({ headersSent: true });
    const next = vi.fn() as unknown as NextFunction;
    const error = new Error('late failure');

    errorHandler(error, req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it('includes the stack trace in development mode', () => {
    const originalNodeEnv = env.NODE_ENV;
    Object.assign(env, { NODE_ENV: 'development' });

    try {
      const req = { path: '/register', method: 'POST' } as Request;
      const res = createResponse();
      const next = vi.fn() as unknown as NextFunction;
      const error = new Error('dev error');

      errorHandler(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          stack: error.stack,
        }),
      );
    } finally {
      Object.assign(env, { NODE_ENV: originalNodeEnv });
    }
  });
});
