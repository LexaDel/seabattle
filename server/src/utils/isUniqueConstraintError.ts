import { z } from 'zod';

export function isUniqueConstraintError(error: unknown): boolean {
  return z.object({ code: z.literal('P2002') }).safeParse(error).success;
}
