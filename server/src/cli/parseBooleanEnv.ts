export function parseBooleanEnv(value: string | undefined, name: string): boolean {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) {
    return false;
  }

  if (normalized === '1' || normalized === 'true' || normalized === 'yes') {
    return true;
  }

  if (normalized === '0' || normalized === 'false' || normalized === 'no') {
    return false;
  }

  throw new RangeError(`${name} must be one of: 1, 0, true, false, yes, no`);
}
