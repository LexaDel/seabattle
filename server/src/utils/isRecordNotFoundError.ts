import { z } from 'zod';

export function isRecordNotFoundError(error: unknown): boolean {
  return z.object({ code: z.literal('P2025') }).safeParse(error).success;
}
