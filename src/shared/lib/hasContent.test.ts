import { describe, expect, it } from 'vitest';

import { hasContent } from './hasContent';

describe('hasContent', () => {
  it('returns false for empty values', () => {
    expect(hasContent(undefined)).toBe(false);
    expect(hasContent(null)).toBe(false);
    expect(hasContent('')).toBe(false);
  });

  it('returns true for renderable values', () => {
    expect(hasContent(0)).toBe(true);
    expect(hasContent('text')).toBe(true);
    expect(hasContent(false)).toBe(true);
  });
});
