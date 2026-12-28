import { sanitizeBackfillError } from '../services/backfill/index.js';

export function formatCliError(error: unknown): string {
  if (error instanceof RangeError) {
    return error.message;
  }

  return sanitizeBackfillError(error);
}
