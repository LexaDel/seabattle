import { describe, expect, it } from 'vitest';

import { getCorsOrigin } from './cors.js';

describe('getCorsOrigin', () => {
  it('allows any localhost port in development', () => {
    const origin = getCorsOrigin('development', 'http://localhost:8080') as RegExp;

    expect(origin.test('http://localhost:8080')).toBe(true);
    expect(origin.test('http://localhost:8081')).toBe(true);
    expect(origin.test('http://127.0.0.1:4173')).toBe(true);
    expect(origin.test('https://example.com')).toBe(false);
  });

  it('uses the configured origin outside development', () => {
    expect(getCorsOrigin('production', 'https://seabattle.example.com')).toBe('https://seabattle.example.com');
    expect(getCorsOrigin('test', 'http://localhost:4173')).toBe('http://localhost:4173');
  });
});
