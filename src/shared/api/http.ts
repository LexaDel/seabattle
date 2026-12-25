interface RequestOptions {
  method?: 'GET' | 'POST';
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
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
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
    throw new ApiError(API_NETWORK_ERROR_MESSAGE, 0);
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

  throw new ApiError(message, response.status);
}
