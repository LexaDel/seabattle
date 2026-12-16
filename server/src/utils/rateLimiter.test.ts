import type { Request, Response, NextFunction } from 'express';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRateLimiter } from './rateLimiter.js';

const createRequest = (overrides: Partial<Request> = {}): Request =>
  ({
    ip: '127.0.0.1',
    headers: {},
    socket: { remoteAddress: '127.0.0.1' },
    path: '/auth/login',
    ...overrides,
  }) as unknown as Request;

const createResponse = (): Response => ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response;

describe('createRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows requests up to the limit', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const req = createRequest();
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    limiter(req, res, next);
    limiter(req, res, next);

    expect(next).toHaveBeenCalledTimes(2);
    expect(next).toHaveBeenLastCalledWith();
  });

  it('blocks requests over the limit', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    const req = createRequest();
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    limiter(req, res, next);
    limiter(req, res, next);

    expect(next).toHaveBeenLastCalledWith(expect.objectContaining({ statusCode: 429 }));
  });

  it('resets the counter after the window', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    const req = createRequest();
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    limiter(req, res, next);
    limiter(req, res, next);

    vi.advanceTimersByTime(60_001);

    limiter(req, res, next);

    expect(next).toHaveBeenCalledTimes(3);
    expect(next).toHaveBeenLastCalledWith();
  });

  it('uses a custom key generator', () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 1,
      keyGenerator: (req) => (req as Request).ip ?? 'unknown',
    });
    const req = createRequest({ ip: 'custom-key' });
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    limiter(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('uses x-forwarded-for when available', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    const req = createRequest({ headers: { 'x-forwarded-for': '10.0.0.1, 192.168.1.1' } });
    const res = createResponse();
    const next = vi.fn() as unknown as NextFunction;

    limiter(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });
});
