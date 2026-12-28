import type { Request, Response, NextFunction } from 'express';

import { ApiError } from './ApiError.js';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  keyGenerator?: (req: Request) => string;
}

// Shared fixed-window check usable outside Express (e.g. Socket.IO handlers by userId).
export function createRateLimitCheck(options: { windowMs: number; max: number }): (key: string) => boolean {
  const store = new Map<string, RateLimitEntry>();

  return function checkRateLimit(key: string): boolean {
    const now = Date.now();
    const entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      return true;
    }

    entry.count += 1;
    return entry.count <= options.max;
  };
}

export function createRateLimiter(options: RateLimiterOptions) {
  const checkRateLimit = createRateLimitCheck(options);

  return function rateLimiter(req: Request, _res: Response, next: NextFunction): void {
    const key = options.keyGenerator?.(req) ?? getClientIp(req);

    if (checkRateLimit(key)) {
      next();
      return;
    }

    next(new ApiError('Too many requests', 429));
  };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];

  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }

  return req.socket.remoteAddress ?? 'unknown';
}
