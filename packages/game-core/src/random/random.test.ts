// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { random } from './random';

describe('random', () => {
  it('returns the lower bound when Math.random returns 0', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    expect(random(10)).toBe(0);
  });

  it('never returns the upper bound', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);

    expect(random(10)).toBe(9);
  });

  it('returns a value inside the [min, max) range', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(random(10, 5)).toBe(7);
  });

  it('uses 0 as the default minimum', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(random(10)).toBe(5);
  });
});
