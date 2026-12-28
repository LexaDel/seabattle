import type { NextFunction, Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it, vi } from 'vitest';

import { apiNotFoundMiddleware } from './apiNotFound.middleware.js';

describe('apiNotFoundMiddleware', () => {
  it('returns a JSON 404 response with a stable code', () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const res = { status, json } as unknown as Response;

    apiNotFoundMiddleware({} as Request, res, vi.fn() as unknown as NextFunction);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      status: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: 'API route not found',
    });
  });
});
