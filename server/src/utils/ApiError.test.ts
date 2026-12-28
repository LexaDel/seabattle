import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { ApiError } from './ApiError.js';

describe('ApiError', () => {
  it('stores the message and status code', () => {
    const error = new ApiError('Not found', 404);

    expect(error.message).toBe('Not found');
    expect(error.statusCode).toBe(404);
    expect(error.isOperational).toBe(true);
    expect(error.code).toBe(ERROR_CODES.NOT_FOUND);
  });

  it('defaults status code to 500 and code to INTERNAL_ERROR', () => {
    const error = new ApiError('Something went wrong');

    expect(error.statusCode).toBe(500);
    expect(error.code).toBe(ERROR_CODES.INTERNAL_ERROR);
  });

  it('maps default codes for HTTP statuses', () => {
    expect(new ApiError('Bad request', 400).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(new ApiError('Unauthorized', 401).code).toBe(ERROR_CODES.UNAUTHORIZED);
    expect(new ApiError('Forbidden', 403).code).toBe(ERROR_CODES.FORBIDDEN);
    expect(new ApiError('Conflict', 409).code).toBe(ERROR_CODES.CONFLICT);
    expect(new ApiError('Gone', 410).code).toBe(ERROR_CODES.GONE);
    expect(new ApiError('Too many', 429).code).toBe(ERROR_CODES.RATE_LIMITED);
  });

  it('keeps an explicit stable code', () => {
    const error = new ApiError('Email verification is required', 403, ERROR_CODES.EMAIL_NOT_VERIFIED);

    expect(error.statusCode).toBe(403);
    expect(error.code).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
  });
});
