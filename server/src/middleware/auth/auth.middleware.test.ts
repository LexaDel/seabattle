import type { Request, Response, NextFunction } from 'express';

import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { env } from '../../config/env.js';
import { authMiddleware } from './auth.middleware.js';

const createResponse = (): Response => ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response;

describe('authMiddleware', () => {
  let res: Response;
  let next: NextFunction;

  beforeEach(() => {
    res = createResponse();
    next = vi.fn() as unknown as NextFunction;
  });

  it('rejects requests without an Authorization header', () => {
    expect(() => authMiddleware({ headers: {} } as Request, res, next)).toThrow('Unauthorized');
  });

  it('rejects requests with a non-Bearer token', () => {
    expect(() => authMiddleware({ headers: { authorization: 'Basic dXNlcjpwYXNz' } } as Request, res, next)).toThrow(
      'Unauthorized',
    );
  });

  it('rejects requests with an invalid access token', () => {
    expect(() => authMiddleware({ headers: { authorization: 'Bearer invalid-token' } } as Request, res, next)).toThrow(
      'Unauthorized',
    );
  });

  it('sets userId from a valid access token', () => {
    const token = jwt.sign({ userId: 'user-1' }, env.JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;

    authMiddleware(req, res, next);

    expect(req.userId).toBe('user-1');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows requests to pass when AUTH_BYPASS is enabled', () => {
    const originalBypass = env.AUTH_BYPASS;
    Object.assign(env, { AUTH_BYPASS: true });

    try {
      const req = { headers: { authorization: 'Bearer fake-token' } } as Request;

      authMiddleware(req, res, next);

      expect(req.userId).toBe('bypass-user-id');
      expect(next).toHaveBeenCalledTimes(1);
    } finally {
      Object.assign(env, { AUTH_BYPASS: originalBypass });
    }
  });
});
