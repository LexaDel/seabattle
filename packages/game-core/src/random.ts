export type RandomFn = (max: number, min?: number) => number;

export function random(max: number, min = 0): number {
  return Math.floor(Math.random() * (max - min) + min);
}

/**
 * Deterministic RNG (mulberry32) for reproducible placement and AI moves.
 */
export function createRandom(seed: number): RandomFn {
  let state = seed >>> 0;
  return (max, min = 0) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(value * (max - min) + min);
  };
}
