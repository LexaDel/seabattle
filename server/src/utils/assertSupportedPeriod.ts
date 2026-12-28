import { ERROR_CODES } from '@seabattle/game-protocol';

import { ApiError } from './ApiError.js';

export function assertSupportedPeriod(value: unknown): void {
  if (value === undefined) {
    return;
  }

  if (typeof value !== 'string') {
    throw new ApiError('Invalid period parameter', 400, ERROR_CODES.VALIDATION_ERROR);
  }

  if (value !== 'all') {
    throw new ApiError('Only period "all" is supported', 400, ERROR_CODES.UNSUPPORTED_PERIOD);
  }
}
