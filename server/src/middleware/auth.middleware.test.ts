import type { Request, Response, NextFunction } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { env } from '../config/env.js';
import { authMiddleware } from './auth.middleware.js';

const createResponse = (): Response =>
  ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response;

describe('authMiddleware', () => {
  let res: Response;
  let next: NextFunction;

  beforeEach(() => {
    res = createResponse();
    next = vi.fn() as unknown as NextFunction;
  });

  it('rejects requests without a Bearer token', () => {
    expect(() =>
      authMiddleware({ headers: {} } as Request, res, next),
    ).toThrow('Unauthorized: Missing or invalid token');
  });

  it('rejects requests with a non-Bearer token', () => {
    expect(() =>
      authMiddleware(
        { headers: { authorization: 'Basic dXNlcjpwYXNz' } } as Request,
        res,
        next,
      ),
    ).toThrow('Unauthorized: Missing or invalid token');
  });

  it('does not pass valid Bearer tokens while JWT verification is a TODO', () => {
    expect(() =>
      authMiddleware(
        { headers: { authorization: 'Bearer fake-token' } } as Request,
        res,
        next,
      ),
    ).toThrow('Authentication not implemented');
  });

  it('allows requests to pass when AUTH_BYPASS is enabled', () => {
    const originalBypass = env.AUTH_BYPASS;
    Object.assign(env, { AUTH_BYPASS: true });

    try {
      authMiddleware(
        { headers: { authorization: 'Bearer fake-token' } } as Request,
        res,
        next,
      );

      expect(next).toHaveBeenCalledTimes(1);
    } finally {
      Object.assign(env, { AUTH_BYPASS: originalBypass });
    }
  });
});
