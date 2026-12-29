import type { ErrorCode } from '@seabattle/game-protocol';

import { ERROR_CODES, isErrorCode } from '@seabattle/game-protocol';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string;
}

interface ApiSuccess<T> {
  success: true;
  data: T;
}

interface ApiFailure {
  success: false;
  message?: string;
  status?: number;
  code?: string;
}

export class ApiError extends Error {
  status: number;
  code: ErrorCode;

  constructor(message: string, status: number, code?: ErrorCode) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code ?? getDefaultErrorCode(status);
  }
}

function getDefaultErrorCode(status: number): ErrorCode {
  switch (status) {
    case 0:
      return ERROR_CODES.NETWORK_ERROR;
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

export const API_NETWORK_ERROR_MESSAGE = 'Could not connect to the server. Check your connection.';

export function formatServerErrorMessage(status: number): string {
  return `Server error (${status})`;
}

const serverUrl = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
const apiBaseUrl = `${serverUrl}/api/v1`;

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.accessToken !== undefined) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(API_NETWORK_ERROR_MESSAGE, 0, ERROR_CODES.NETWORK_ERROR);
  }

  if (response.ok && response.status === 204) {
    return undefined as T;
  }

  let payload: ApiSuccess<T> | ApiFailure | null = null;

  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    payload = null;
  }

  if (response.ok && payload !== null && payload.success) {
    return payload.data;
  }

  const message =
    payload !== null && !payload.success && typeof payload.message === 'string' && payload.message.length > 0
      ? payload.message
      : formatServerErrorMessage(response.status);
  const code = payload !== null && !payload.success && isErrorCode(payload.code) ? payload.code : undefined;

  throw new ApiError(message, response.status, code);
}
