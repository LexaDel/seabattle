import type { NextFunction, Request, Response } from 'express';

import { describe, expect, it, vi } from 'vitest';

import { noStoreMiddleware } from './noStore.middleware.js';

describe('noStoreMiddleware', () => {
  it('sets Cache-Control: no-store and continues', () => {
    const setHeader = vi.fn();
    const res = { setHeader } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;

    noStoreMiddleware({} as Request, res, next);

    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
