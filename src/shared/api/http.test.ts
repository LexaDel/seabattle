import { ERROR_CODES } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, API_NETWORK_ERROR_MESSAGE, apiRequest, formatServerErrorMessage } from './http';

const originalApiUrl = process.env.API_URL;

function jsonResponse(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload,
  } as Response;
}

describe('apiRequest', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    delete process.env.API_URL;
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();

    if (originalApiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = originalApiUrl;
    }
  });

  it('returns data from a successful GET request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: { id: 1 } }));

    const result = await apiRequest<{ id: number }>('/health');

    expect(result).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      body: undefined,
    });
  });

  it('sends JSON body and bearer token for authenticated POST requests', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: { message: 'ok' } }));

    await apiRequest('/auth/logout', {
      method: 'POST',
      body: { refreshToken: 'refresh' },
      accessToken: 'access',
    });

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer access',
      },
      body: JSON.stringify({ refreshToken: 'refresh' }),
    });
  });

  it('supports PATCH requests with a JSON body and bearer token', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: { mode: 'INVISIBLE' } }));

    const result = await apiRequest<{ mode: string }>('/friends/presence-mode', {
      method: 'PATCH',
      body: { mode: 'INVISIBLE' },
      accessToken: 'access',
    });

    expect(result).toEqual({ mode: 'INVISIBLE' });
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/friends/presence-mode', {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer access',
      },
      body: JSON.stringify({ mode: 'INVISIBLE' }),
    });
  });

  it('supports DELETE requests and returns undefined for 204 No Content', async () => {
    const json = vi.fn();
    fetchMock.mockResolvedValue({ ok: true, status: 204, json } as unknown as Response);

    const result = await apiRequest<void>('/friends/user-1', {
      method: 'DELETE',
      accessToken: 'access',
    });

    expect(result).toBeUndefined();
    expect(json).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/friends/user-1', {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer access',
      },
      body: undefined,
    });
  });

  it('uses API_URL as the server base URL', async () => {
    process.env.API_URL = 'https://api.example.com/';
    vi.resetModules();
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: null }));

    const { apiRequest: requestWithEnv } = await import('./http');
    await requestWithEnv('/ping');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/ping',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('throws ApiError with the server message and status', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: false, status: 401, message: 'Invalid email or password' }, false, 401),
    );

    await expect(apiRequest('/auth/login')).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Invalid email or password',
      status: 401,
      code: ERROR_CODES.UNAUTHORIZED,
    });
  });

  it('keeps the stable error code returned by the server', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          success: false,
          status: 403,
          code: ERROR_CODES.EMAIL_NOT_VERIFIED,
          message: 'Email verification is required for online play and statistics',
        },
        false,
        403,
      ),
    );

    await expect(apiRequest('/matches')).rejects.toMatchObject({
      message: 'Email verification is required for online play and statistics',
      status: 403,
      code: ERROR_CODES.EMAIL_NOT_VERIFIED,
    });
  });

  it('ignores an unknown server error code and falls back to the status mapping', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: false, status: 409, code: 'SOME_FUTURE_CODE', message: 'Conflict' }, false, 409),
    );

    await expect(apiRequest('/matches')).rejects.toMatchObject({
      message: 'Conflict',
      status: 409,
      code: ERROR_CODES.CONFLICT,
    });
  });

  it('falls back to a generic message when the response has no JSON payload', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('not json');
      },
    } as unknown as Response);

    await expect(apiRequest('/broken')).rejects.toMatchObject({
      message: formatServerErrorMessage(500),
      status: 500,
    });
  });

  it('falls back to a generic message when the server message is empty', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: false, message: '' }, false, 400));

    await expect(apiRequest('/auth/register')).rejects.toMatchObject({
      message: formatServerErrorMessage(400),
      status: 400,
    });
  });

  it('wraps network failures into ApiError with status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await apiRequest('/health').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: API_NETWORK_ERROR_MESSAGE,
      status: 0,
      code: ERROR_CODES.NETWORK_ERROR,
    });
  });
});
