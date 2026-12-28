import type { z } from 'zod';

import type { ErrorCode } from './errors';

import { ERROR_CODES } from './errors';

export function parsePayload<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);

  if (!result.success) {
    const error = new Error(result.error.issues[0]?.message ?? 'Invalid payload') as Error & { code: ErrorCode };
    error.code = ERROR_CODES.VALIDATION_ERROR;
    throw error;
  }

  return result.data;
}
