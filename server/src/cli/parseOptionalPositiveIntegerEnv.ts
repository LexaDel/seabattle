import { validatePositiveInteger } from '../services/backfill/index.js';
import { parseIntegerEnv } from './parseIntegerEnv.js';

export function parseOptionalPositiveIntegerEnv(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value.trim() === '') {
    return undefined;
  }

  return validatePositiveInteger(parseIntegerEnv(value, 1, name), name);
}
