import { describe, expect, it } from 'vitest';

import { ApiError } from './ApiError.js';

describe('ApiError', () => {
  it('stores the message and status code', () => {
    const error = new ApiError('Not found', 404);

    expect(error.message).toBe('Not found');
    expect(error.statusCode).toBe(404);
    expect(error.isOperational).toBe(true);
  });

  it('defaults status code to 500', () => {
    const error = new ApiError('Something went wrong');

    expect(error.statusCode).toBe(500);
  });
});
