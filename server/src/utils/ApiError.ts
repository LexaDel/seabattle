import type { ErrorCode } from '@seabattle/game-protocol';

import { ERROR_CODES } from '@seabattle/game-protocol';

export class ApiError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public code: ErrorCode;

  constructor(message: string, statusCode: number = 500, code?: ErrorCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code ?? getDefaultErrorCode(statusCode);
  }
}

function getDefaultErrorCode(statusCode: number): ErrorCode {
  switch (statusCode) {
    case 400:
      return ERROR_CODES.VALIDATION_ERROR;
    case 401:
      return ERROR_CODES.UNAUTHORIZED;
    case 403:
      return ERROR_CODES.FORBIDDEN;
    case 404:
      return ERROR_CODES.NOT_FOUND;
    case 409:
      return ERROR_CODES.CONFLICT;
    case 410:
      return ERROR_CODES.GONE;
    case 429:
      return ERROR_CODES.RATE_LIMITED;
    default:
      return ERROR_CODES.INTERNAL_ERROR;
  }
}
