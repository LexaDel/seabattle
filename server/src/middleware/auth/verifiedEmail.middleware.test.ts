import type { Request, Response, NextFunction } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/user/user.service.js', () => ({
  EMAIL_VERIFICATION_REQUIRED_MESSAGE: 'Email verification is required for online play and statistics',
  isEmailVerified: vi.fn(),
}));

import { ERROR_CODES } from '@seabattle/game-protocol';

import { env } from '../../config/env.js';
import { isEmailVerified } from '../../services/user/user.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { verifiedEmailMiddleware } from './verifiedEmail.middleware.js';

const createResponse = (): Response => ({}) as Response;

describe('verifiedEmailMiddleware', () => {
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();
    next = vi.fn() as unknown as NextFunction;
  });

  it('rejects unauthenticated requests', async () => {
    const req = { userId: undefined } as unknown as Request;

    await verifiedEmailMiddleware(req, createResponse(), next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
    expect(isEmailVerified).not.toHaveBeenCalled();
  });

  it('rejects an unverified email with 403', async () => {
    const req = { userId: 'user-1' } as unknown as Request;
    vi.mocked(isEmailVerified).mockResolvedValue(false);

    await verifiedEmailMiddleware(req, createResponse(), next);

    const error = vi.mocked(next).mock.calls[0][0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
    expect(error.message).toBe('Email verification is required for online play and statistics');
  });

  it('allows a verified email', async () => {
    const req = { userId: 'user-1' } as unknown as Request;
    vi.mocked(isEmailVerified).mockResolvedValue(true);

    await verifiedEmailMiddleware(req, createResponse(), next);

    expect(isEmailVerified).toHaveBeenCalledWith('user-1');
    expect(next).toHaveBeenCalledWith();
  });

  it('passes service errors to the error handler', async () => {
    const req = { userId: 'user-1' } as unknown as Request;
    const error = new Error('database unavailable');
    vi.mocked(isEmailVerified).mockRejectedValue(error);

    await verifiedEmailMiddleware(req, createResponse(), next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it('allows local development bypass', async () => {
    const originalBypass = env.AUTH_BYPASS;
    Object.assign(env, { AUTH_BYPASS: true });

    try {
      const req = { userId: 'bypass-user-id' } as unknown as Request;

      await verifiedEmailMiddleware(req, createResponse(), next);

      expect(next).toHaveBeenCalledWith();
      expect(isEmailVerified).not.toHaveBeenCalled();
    } finally {
      Object.assign(env, { AUTH_BYPASS: originalBypass });
    }
  });
});
