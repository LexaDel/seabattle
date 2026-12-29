// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { Ship } from './ship';

describe('Ship', () => {
  it('stores its size and starts with full health', () => {
    const ship = new Ship(4);

    expect(ship.getSize()).toBe(4);
    expect(ship.getHealth()).toBe(4);
  });

  it('decreases health on every hit', () => {
    const ship = new Ship(3);

    expect(ship.hit()).toBe(false);
    expect(ship.getHealth()).toBe(2);

    expect(ship.hit()).toBe(false);
    expect(ship.getHealth()).toBe(1);
  });

  it('reports death when the last deck is hit', () => {
    const ship = new Ship(1);

    expect(ship.hit()).toBe(true);
    expect(ship.getHealth()).toBe(0);
  });
});
