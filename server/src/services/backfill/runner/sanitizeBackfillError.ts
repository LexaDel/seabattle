export function sanitizeBackfillError(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return 'Unknown error';
  }

  const rawName = (error as { name?: unknown }).name;
  const rawCode = (error as { code?: unknown }).code;
  const name = typeof rawName === 'string' && /^[A-Za-z][A-Za-z0-9_]*$/.test(rawName) ? rawName : 'Error';
  const code = typeof rawCode === 'string' && /^[A-Za-z0-9_]+$/.test(rawCode) ? rawCode : null;

  return code ? `${name} (${code})` : name;
}
