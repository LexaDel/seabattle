import type { Request, Response, NextFunction } from 'express';
import { describe, expect, it, vi } from 'vitest';

import { asyncHandler } from './asyncHandler.js';

const createMockResponse = (): Response =>
  ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response;

describe('asyncHandler', () => {
  it('awaits a successful async handler', async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    const next = vi.fn();

    await asyncHandler(handler)(
      {} as Request,
      createMockResponse(),
      next as NextFunction,
    );

    expect(handler).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards async errors to next()', async () => {
    const error = new Error('boom');
    const handler = vi.fn().mockRejectedValue(error);
    const next = vi.fn();

    await asyncHandler(handler)(
      {} as Request,
      createMockResponse(),
      next as NextFunction,
    );

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(error);
  });
});
