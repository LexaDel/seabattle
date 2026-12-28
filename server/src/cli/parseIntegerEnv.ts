export function parseIntegerEnv(value: string | undefined, fallback: number, name: string): number {
  const normalized = value?.trim();

  if (!normalized) {
    return fallback;
  }

  if (!/^-?\d+$/.test(normalized)) {
    throw new RangeError(`${name} must be an integer`);
  }

  return Number.parseInt(normalized, 10);
}
